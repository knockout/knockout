
ko.utils.domNodeDisposal = new (function () {
    var domDataKey = ko.utils.domData.nextKey();
    var cleanableNodeTypes = { 1: true, 8: true, 9: true };       // Element, Comment, Document
    var cleanableNodeTypesWithDescendants = { 1: true, 9: true }; // Element, Document

    function getDisposeCallbacksCollection(node, createIfNotFound) {
        var allDisposeCallbacks = ko.utils.domData.get(node, domDataKey);
        if ((allDisposeCallbacks === undefined) && createIfNotFound) {
            allDisposeCallbacks = [];
            ko.utils.domData.set(node, domDataKey, allDisposeCallbacks);
        }
        return allDisposeCallbacks;
    }
    function destroyCallbacksCollection(node) {
        ko.utils.domData.set(node, domDataKey, undefined);
    }

    function recordFirstError(errors, error) {
        if (!errors.length)
            errors.push(error);
    }

    function cleanSingleNode(node, errors) {
        // Run the dispose callbacks if their collection can be read.
        try {
            var callbacks = getDisposeCallbacksCollection(node, false);
            if (callbacks) {
                callbacks = callbacks.slice(0); // Clone, as the array may be modified during iteration (typically, callbacks will remove themselves)
                for (var i = 0; i < callbacks.length; i++) {
                    try {
                        callbacks[i](node);
                    } catch (e) {
                        recordFirstError(errors, e);
                    }
                }
            }
        } catch (e) {
            recordFirstError(errors, e);
        }

        // Erase the DOM data
        try {
            ko.utils.domData.clear(node);
        } catch (e) {
            recordFirstError(errors, e);
        }

        // Perform cleanup needed by external libraries (currently only jQuery, but can be extended)
        try {
            ko.utils.domNodeDisposal["cleanExternalData"](node);
        } catch (e) {
            recordFirstError(errors, e);
        }

        // Clear any immediate-child comment nodes, as these wouldn't have been found by
        // node.getElementsByTagName("*") in cleanNode() (comment nodes aren't elements)
        try {
            if (cleanableNodeTypesWithDescendants[node.nodeType]) {
                cleanNodesInList(node.childNodes, true/*onlyComments*/, errors);
            }
        } catch (e) {
            recordFirstError(errors, e);
        }
    }

    function cleanNodesInList(nodeList, onlyComments, errors) {
        var cleanedNodes = [], recovering = false;
        for (var i = 0; ; i++) {
            try {
                if (!(i < nodeList.length))
                    break;
            } catch (e) {
                recordFirstError(errors, e);
                break;
            }

            try {
                var node = nodeList[i];
                if ((onlyComments && node.nodeType !== 8) ||
                    (recovering && ko.utils.arrayIndexOf(cleanedNodes, node) !== -1))
                    continue;
            } catch (e) {
                recordFirstError(errors, e);
                continue;
            }

            cleanedNodes.push(node);
            cleanSingleNode(node, errors);
            try {
                if (nodeList[i] !== node) {
                    var previousIndex = i;
                    while (previousIndex-- && ko.utils.arrayIndexOf(cleanedNodes, nodeList[previousIndex]) == -1) {}
                    i = previousIndex;
                }
            } catch (e) {
                recordFirstError(errors, e);
                // Retry this index and any earlier slots into which uncleaned nodes may have shifted.
                // During recovery, each restart requires cleaning a previously unseen node.
                recovering = true;
                i = -1;
            }
        }
    }

    return {
        addDisposeCallback : function(node, callback) {
            if (typeof callback != "function")
                throw new Error("Callback must be a function");
            getDisposeCallbacksCollection(node, true).push(callback);
        },

        removeDisposeCallback : function(node, callback) {
            var callbacksCollection = getDisposeCallbacksCollection(node, false);
            if (callbacksCollection) {
                ko.utils.arrayRemoveItem(callbacksCollection, callback);
                if (callbacksCollection.length == 0)
                    destroyCallbacksCollection(node);
            }
        },

        cleanNode : function(node) {
            ko.dependencyDetection.ignore(function () {
                // Share the first cleanup error across the traversal, including falsy thrown values.
                var errors = [];
                try {
                    // First clean this node, where applicable
                    if (cleanableNodeTypes[node.nodeType]) {
                        cleanSingleNode(node, errors);

                        // ... then its descendants, where applicable
                        if (cleanableNodeTypesWithDescendants[node.nodeType]) {
                            cleanNodesInList(node.getElementsByTagName("*"), false/*onlyComments*/, errors);
                        }
                    }
                } catch (e) {
                    recordFirstError(errors, e);
                }
                if (errors.length)
                    throw errors[0];
            });

            return node;
        },

        removeNode : function(node) {
            var errors = [];
            try {
                ko.cleanNode(node);
            } catch (e) {
                errors.push(e);
            }
            try {
                if (node.parentNode)
                    node.parentNode.removeChild(node);
            } finally {
                if (errors.length)
                    throw errors[0];
            }
        },

        "cleanExternalData" : function (node) {
            // Special support for jQuery here because it's so commonly used.
            // Many jQuery plugins (including jquery.tmpl) store data using jQuery's equivalent of domData
            // so notify it to tear down any resources associated with the node & descendants here.
            if (jQueryInstance && (typeof jQueryInstance['cleanData'] == "function"))
                jQueryInstance['cleanData']([node]);
        }
    };
})();
ko.cleanNode = ko.utils.domNodeDisposal.cleanNode; // Shorthand name for convenience
ko.removeNode = ko.utils.domNodeDisposal.removeNode; // Shorthand name for convenience
ko.exportSymbol('cleanNode', ko.cleanNode);
ko.exportSymbol('removeNode', ko.removeNode);
ko.exportSymbol('utils.domNodeDisposal', ko.utils.domNodeDisposal);
ko.exportSymbol('utils.domNodeDisposal.addDisposeCallback', ko.utils.domNodeDisposal.addDisposeCallback);
ko.exportSymbol('utils.domNodeDisposal.removeDisposeCallback', ko.utils.domNodeDisposal.removeDisposeCallback);
