var attrHtmlToJavaScriptMap = { 'class': 'className', 'for': 'htmlFor' };

// Attributes whose value is a URL. Values bound to these must not be
// allowed to smuggle in a script-executing scheme (see sanitizeAttrValue).
var urlAttributes = {
    'href': true, 'src': true, 'action': true, 'formaction': true,
    'xlink:href': true, 'cite': true, 'background': true,
    'longdesc': true, 'poster': true, 'data': true
};

// Neutralise dangerous URL schemes in bound attribute values, following
// the approach used by Ember and Angular: prefix the value with
// "unsafe:" so the browser treats it as a harmless relative URL.
// javascript:/vbscript: URLs execute script when activated, and data:
// URLs load an attacker-controlled document in iframe/object/embed
// (data: elsewhere, e.g. data:image in an img src, is left alone).
function sanitizeAttrValue(element, attrName, attrValue) {
    if (!urlAttributes.hasOwnProperty(attrName.toLowerCase())) {
        return attrValue;
    }
    // Browsers ignore tab/LF/CR anywhere in a URL and leading C0
    // controls/space when determining its scheme, so strip those
    // before checking it (e.g. "java\tscript:" still executes).
    var normalized = attrValue.replace(/[\t\n\r]/g, '')
            .replace(/^[\u0000-\u0020]+/, ''),
        schemeMatch = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(normalized),
        scheme = schemeMatch && schemeMatch[1].toLowerCase(),
        tagName = element.tagName && element.tagName.toLowerCase();
    if (scheme === 'javascript' || scheme === 'vbscript' ||
            (scheme === 'data' &&
                (tagName === 'iframe' || tagName === 'object' ||
                    tagName === 'embed'))) {
        return 'unsafe:' + attrValue;
    }
    return attrValue;
}
ko.bindingHandlers['attr'] = {
    'update': function(element, valueAccessor, allBindings) {
        var value = ko.utils.unwrapObservable(valueAccessor()) || {};
        ko.utils.objectForEach(value, function(attrName, attrValue) {
            // Event-handler attributes (onclick, onerror, ...) execute
            // script; never set them from a binding.
            if (/^on/i.test(attrName)) {
                element.removeAttribute(attrName);
                return;
            }
            attrValue = ko.utils.unwrapObservable(attrValue);

            // Find the namespace of this attribute, if any.
            var prefixLen = attrName.indexOf(':');
            var namespace = "lookupNamespaceURI" in element && prefixLen > 0 && element.lookupNamespaceURI(attrName.substr(0, prefixLen));

            // To cover cases like "attr: { checked:someProp }", we want to remove the attribute entirely
            // when someProp is a "no value"-like value (strictly null, false, or undefined)
            // (because the absence of the "checked" attr is how to mark an element as not checked, etc.)
            var toRemove = (attrValue === false) || (attrValue === null) || (attrValue === undefined);
            if (toRemove) {
                namespace ? element.removeAttributeNS(namespace, attrName) : element.removeAttribute(attrName);
            } else {
                attrValue = sanitizeAttrValue(element, attrName, attrValue.toString());
            }

            // In IE <= 7 and IE8 Quirks Mode, you have to use the JavaScript property name instead of the
            // HTML attribute name for certain attributes. IE8 Standards Mode supports the correct behavior,
            // but instead of figuring out the mode, we'll just set the attribute through the JavaScript
            // property for IE <= 8.
            if (ko.utils.ieVersion <= 8 && attrName in attrHtmlToJavaScriptMap) {
                attrName = attrHtmlToJavaScriptMap[attrName];
                if (toRemove)
                    element.removeAttribute(attrName);
                else
                    element[attrName] = attrValue;
            } else if (!toRemove) {
                namespace ? element.setAttributeNS(namespace, attrName, attrValue) : element.setAttribute(attrName, attrValue);
            }

            // Treat "name" specially - although you can think of it as an attribute, it also needs
            // special handling on older versions of IE (https://github.com/SteveSanderson/knockout/pull/333)
            // Deliberately being case-sensitive here because XHTML would regard "Name" as a different thing
            // entirely, and there's no strong reason to allow for such casing in HTML.
            if (attrName === "name") {
                ko.utils.setElementName(element, toRemove ? "" : attrValue);
            }
        });
    }
};
