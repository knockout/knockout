describe('Native template engine', function() {
    function ensureNodeExistsAndIsEmpty(id, tagName, type) {
        var existingNode = document.getElementById(id);
        if (existingNode != null)
            existingNode.parentNode.removeChild(existingNode);
        var resultNode = document.createElement(tagName || "div");
        resultNode.id = id;
        if (type)
            resultNode.setAttribute("type", type);
        document.body.appendChild(resultNode);
        return resultNode;
    }

    beforeEach(jasmine.prepareTestNode);

    describe('Named templates', function () {
        function testRenderTemplate(templateElem, templateElemId, templateElementProp) {
            templateElementProp || (templateElementProp = "innerHTML");
            templateElem[templateElementProp] = "name: <div data-bind='text: name'></div>";

            ko.renderTemplate(templateElemId, { name: 'bert' }, null, testNode);
            expect(testNode).toContainHtml("name: <div data-bind=\"text: name\">bert</div>");

            // A second render also works
            ko.renderTemplate(templateElemId, { name: 'tom' }, null, testNode);
            expect(testNode).toContainHtml("name: <div data-bind=\"text: name\">tom</div>");

            // A change to the element contents is picked up
            templateElem[templateElementProp] = "welcome <div data-bind='text: name'></div>";
            ko.renderTemplate(templateElemId, { name: 'dave' }, null, testNode);
            expect(testNode).toContainHtml("welcome <div data-bind=\"text: name\">dave</div>");
        }

        it('can display static content from regular DOM element', function () {
            var testDivTemplate = ensureNodeExistsAndIsEmpty("testDivTemplate");
            testDivTemplate.innerHTML = "this is some static content";
            ko.renderTemplate("testDivTemplate", null, null, testNode);
            expect(testNode).toContainHtml("this is some static content");
        });

        it('can fetch template from regular DOM element and data-bind on results', function () {
            var testDivTemplate = ensureNodeExistsAndIsEmpty("testDivTemplate");
            testRenderTemplate(testDivTemplate, "testDivTemplate");
        });

        it('can fetch template from <script> elements and data-bind on results', function () {
            var testScriptTemplate = ensureNodeExistsAndIsEmpty("testScriptTemplate", "script", "text/html");
            testRenderTemplate(testScriptTemplate, "testScriptTemplate", "text");
        });

        if (document.createElementNS && document.createElementNS("http://www.w3.org/2000/svg", "svg").createSVGRect) {
            describe('SVG script templates', function () {
                var svgNamespace = "http://www.w3.org/2000/svg", template;

                beforeEach(function () {
                    template = ensureNodeExistsAndIsEmpty("shapeTemplate", "script", "text/html");
                });

                afterEach(function () {
                    ko.removeNode(template);
                });

                it('creates SVG shapes and binds their attributes', function () {
                    template.text = "<circle data-bind='attr: { r: radius }'/><path d='M0 0H5'/>";
                    testNode.innerHTML = "<svg><g data-bind=\"template: 'shapeTemplate'\"></g></svg>";
                    var radius = ko.observable(3), group = testNode.firstChild.firstChild;
                    ko.applyBindings({ radius: radius }, testNode);

                    expect(group.firstChild.namespaceURI).toEqual(svgNamespace);
                    expect(group.lastChild.namespaceURI).toEqual(svgNamespace);
                    expect(group.firstChild.getAttribute("r")).toEqual("3");
                    radius(5);
                    expect(group.firstChild.getAttribute("r")).toEqual("5");
                });

                it('reuses a template in HTML, SVG and foreignObject and picks up edits', function () {
                    template.text = "<a></a>";
                    testNode.innerHTML = "<div></div><svg><g></g><foreignObject></foreignObject></svg>";
                    var html = testNode.firstChild, group = testNode.lastChild.firstChild, foreignObject = group.nextSibling;

                    ko.renderTemplate(template.id, {}, null, html);
                    ko.renderTemplate(template.id, {}, null, group);
                    ko.renderTemplate(template.id, {}, null, foreignObject);
                    expect(html.firstChild.namespaceURI).toEqual(testNode.namespaceURI);
                    expect(group.firstChild.namespaceURI).toEqual(svgNamespace);
                    expect(foreignObject.firstChild.namespaceURI).toEqual(testNode.namespaceURI);

                    template.text = "<a id='changed'></a>";
                    ko.renderTemplate(template.id, {}, null, group);
                    ko.renderTemplate(template.id, {}, null, html);
                    expect(group.firstChild.id).toEqual("changed");
                    expect(group.firstChild.namespaceURI).toEqual(svgNamespace);
                    expect(html.firstChild.id).toEqual("changed");
                    expect(html.firstChild.namespaceURI).toEqual(testNode.namespaceURI);
                });

                it('uses the parent of a virtual foreach or a replaced node', function () {
                    template.text = "<a></a>";
                    testNode.innerHTML = "<svg><!-- ko template: { name: 'shapeTemplate', foreach: [1, 2] } --><!-- /ko --></svg>";
                    ko.applyBindings({}, testNode);
                    var svg = testNode.firstChild;
                    expect(svg.childNodes[1].namespaceURI).toEqual(svgNamespace);
                    expect(svg.childNodes[2].namespaceURI).toEqual(svgNamespace);

                    ko.renderTemplate(template.id, {}, null, svg, "replaceNode");
                    expect(testNode.firstChild.namespaceURI).toEqual(testNode.namespaceURI);
                });
            });
        }

        it('can fetch template from <textarea> elements and data-bind on results', function () {
            var testTextAreaTemplate = ensureNodeExistsAndIsEmpty("testTextAreaTemplate", "textarea"),
                prop = "value";
            testRenderTemplate(testTextAreaTemplate, "testTextAreaTemplate", prop);
        });

        it('can fetch template from <template> elements and data-bind on results', function () {
            var testTemplateTemplate = ensureNodeExistsAndIsEmpty("testTemplateTemplate", "template");
            testRenderTemplate(testTemplateTemplate, "testTemplateTemplate");
        });
    });

    describe('Anonymous templates', function () {
        it('can display static content', function () {
            new ko.templateSources.anonymousTemplate(testNode).text("this is some static content");
            testNode.innerHTML = "irrelevant initial content";
            ko.renderTemplate(testNode, null, null, testNode);
            expect(testNode).toContainHtml("this is some static content");
        });

        it('can data-bind on results', function () {
            new ko.templateSources.anonymousTemplate(testNode).text("name: <div data-bind='text: name'></div>");
            testNode.innerHTML = "irrelevant initial content";
            ko.renderTemplate(testNode, { name: 'bert' }, null, testNode);
            expect(testNode).toContainHtml("name: <div data-bind=\"text: name\">bert</div>");
        });

        it('can be supplied by not giving a template name', function() {
            testNode.innerHTML = "<div data-bind='template: { data: someItem }'>Value: <span data-bind='text: val'></span></div>"

            var viewModel = {
                someItem: { val: 'abc' }
            };
            ko.applyBindings(viewModel, testNode);

            expect(testNode.childNodes[0]).toContainText("Value: abc");
        });

        it('with no content should be rejected', function () {
            testNode.innerHTML = "<div data-bind='template: { data: someItem }'></div>"

            var viewModel = {
                someItem: { val: 'abc' }
            };
            expect(function () {
                ko.applyBindings(viewModel, testNode);
            }).toThrowContaining("no template content");
        });

        it('work in conjunction with foreach', function() {
            testNode.innerHTML = "<div data-bind='template: { foreach: myItems }'><b>Item: <span data-bind='text: itemProp'></span></b></div>";
            var myItems = ko.observableArray([{ itemProp: 'Alpha' }, { itemProp: 'Beta' }, { itemProp: 'Gamma' }]);
            ko.applyBindings({ myItems: myItems }, testNode);

            expect(testNode.childNodes[0].childNodes[0]).toContainText("Item: Alpha");
            expect(testNode.childNodes[0].childNodes[1]).toContainText("Item: Beta");
            expect(testNode.childNodes[0].childNodes[2]).toContainText("Item: Gamma");

            // Can cause re-rendering
            myItems.push({ itemProp: 'Pushed' });
            expect(testNode.childNodes[0].childNodes[0]).toContainText("Item: Alpha");
            expect(testNode.childNodes[0].childNodes[1]).toContainText("Item: Beta");
            expect(testNode.childNodes[0].childNodes[2]).toContainText("Item: Gamma");
            expect(testNode.childNodes[0].childNodes[3]).toContainText("Item: Pushed");

            myItems.splice(1, 1);
            expect(testNode.childNodes[0].childNodes[0]).toContainText("Item: Alpha");
            expect(testNode.childNodes[0].childNodes[1]).toContainText("Item: Gamma");
            expect(testNode.childNodes[0].childNodes[2]).toContainText("Item: Pushed");
        });

        it('may be nested', function() {
            testNode.innerHTML = "<div data-bind='template: { foreach: items }'>"
                                           + "<div data-bind='template: { foreach: children }'>"
                                               + "(Val: <span data-bind='text: $data'></span>, Invocations: <span data-bind='text: $root.invocationCount()'></span>, Parents: <span data-bind='text: $parents.length'></span>)"
                                           + "</div>"
                                      + "</div>";
            var viewModel = {
                invocations: 0, // Verifying # invocations to be sure we're not rendering anything multiple times and discarding the results
                items: ko.observableArray([
                    { children: ko.observableArray(['A1', 'A2', 'A3']) },
                    { children: ko.observableArray(['B1', 'B2']) }
                ])
            };
            viewModel.invocationCount = function() { return ++this.invocations }.bind(viewModel);
            ko.applyBindings(viewModel, testNode);

            expect(testNode.childNodes[0].childNodes[0]).toContainText("(Val: A1, Invocations: 1, Parents: 2)(Val: A2, Invocations: 2, Parents: 2)(Val: A3, Invocations: 3, Parents: 2)");
            expect(testNode.childNodes[0].childNodes[1]).toContainText("(Val: B1, Invocations: 4, Parents: 2)(Val: B2, Invocations: 5, Parents: 2)");

            // Check we can insert without causing anything else to rerender
            viewModel.items()[1].children.unshift('ANew');
            expect(testNode.childNodes[0].childNodes[0]).toContainText("(Val: A1, Invocations: 1, Parents: 2)(Val: A2, Invocations: 2, Parents: 2)(Val: A3, Invocations: 3, Parents: 2)");
            expect(testNode.childNodes[0].childNodes[1]).toContainText("(Val: ANew, Invocations: 6, Parents: 2)(Val: B1, Invocations: 4, Parents: 2)(Val: B2, Invocations: 5, Parents: 2)");
        });
    });

    describe('Data-bind syntax', function () {
        it('should expose parent binding context as $parent if binding with an explicit \"data\" value', function() {
            testNode.innerHTML = "<div data-bind='template: { data: someItem }'>"
                                          + "ValueBound: <span data-bind='text: $parent.parentProp'></span>"
                                      + "</div>";
            ko.applyBindings({ someItem: {}, parentProp: 'Hello' }, testNode);
            expect(testNode.childNodes[0]).toContainText("ValueBound: Hello");
        });

        it('should expose all ancestor binding contexts as $parents, with top frame also given as $root', function() {
            testNode.innerHTML = "<div data-bind='template: { data: outerItem }'>"
                                           + "<div data-bind='template: { data: middleItem }'>"
                                               + "<div data-bind='template: { data: innerItem }'>("
                                                   + "data: <span data-bind='text: $data.val'></span>, "
                                                   + "parent: <span data-bind='text: $parent.val'></span>, "
                                                   + "parents[0]: <span data-bind='text: $parents[0].val'></span>, "
                                                   + "parents[1]: <span data-bind='text: $parents[1].val'></span>, "
                                                   + "parents.length: <span data-bind='text: $parents.length'></span>, "
                                                   + "root: <span data-bind='text: $root.val'></span>"
                                               + ")</div>"
                                           + "</div>"
                                      + "</div>";

            ko.applyBindings({
                val: "ROOT",
                outerItem: {
                    val: "OUTER",
                    middleItem: {
                        val: "MIDDLE",
                        innerItem: { val: "INNER" }
                    }
                }
            }, testNode);
            expect(testNode.childNodes[0].childNodes[0].childNodes[0]).toContainText("(data: INNER, parent: MIDDLE, parents[0]: MIDDLE, parents[1]: OUTER, parents.length: 3, root: ROOT)");
        });
    });
});
