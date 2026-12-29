var attrHtmlToJavaScriptMap = { 'class': 'className', 'for': 'htmlFor' };

// URL-bearing attributes whose values must not carry script-bearing schemes.
var attrUrlAttributes = {
    'href': true, 'src': true, 'action': true, 'formaction': true,
    'xlink:href': true, 'poster': true, 'data': true, 'cite': true,
    'background': true, 'longdesc': true, 'manifest': true, 'ping': true
};

// Elements that load and execute/render the referenced resource in a
// script-capable context when given a data: URL.
var attrActiveContentElements = {
    'script': true, 'iframe': true, 'object': true, 'embed': true
};

function sanitizeAttrUrlValue(element, attrName, attrValue) {
    var normalizedAttrName = attrName.toLowerCase();
    if (!attrUrlAttributes[normalizedAttrName]) {
        return attrValue;
    }
    // Browsers strip leading C0 controls/space and remove tab/CR/LF anywhere
    // in a URL before resolving its scheme, so normalize the same way before
    // checking (e.g. " data:text/javascript,..." or "java\tscript:...").
    var normalizedValue = attrValue.replace(/[\t\r\n]/g, '').replace(/^[\u0000-\u0020]+/, '').toLowerCase();
    if (/^(?:javascript|vbscript):/.test(normalizedValue)) {
        return '';
    }
    var dataMatch = /^data:([^;,]*)/.exec(normalizedValue);
    if (dataMatch) {
        var mediaType = dataMatch[1] || 'text/plain';
        var isScriptBearing = /(?:java|ecma)script/.test(mediaType) ||
            mediaType === 'text/html' ||
            mediaType === 'application/xhtml+xml' ||
            mediaType === 'image/svg+xml';
        var tagName = element && element.tagName ? element.tagName.toLowerCase() : '';
        // A data: URL with a script-bearing media type must never reach an
        // active-content element (script/iframe/object/embed src or data),
        // where e.g. data:text/javascript executes in the page origin for
        // <script>. Navigable href/action targets are blocked as well.
        // Inert uses such as data:image/png (or image/svg+xml) on <img>
        // remain allowed.
        if (isScriptBearing && (attrActiveContentElements[tagName] ||
                normalizedAttrName === 'href' || normalizedAttrName === 'xlink:href' ||
                normalizedAttrName === 'action' || normalizedAttrName === 'formaction')) {
            return '';
        }
    }
    return attrValue;
}

ko.bindingHandlers['attr'] = {
    'update': function(element, valueAccessor, allBindings) {
        var value = ko.utils.unwrapObservable(valueAccessor()) || {};
        ko.utils.objectForEach(value, function(attrName, attrValue) {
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
                attrValue = sanitizeAttrUrlValue(element, attrName, attrValue.toString());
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
