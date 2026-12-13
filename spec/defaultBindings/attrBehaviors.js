describe('Binding: Attr', function() {
    beforeEach(jasmine.prepareTestNode);

    it('Should be able to set arbitrary attribute values', function() {
        var model = { myValue: "first value" };
        testNode.innerHTML = "<div data-bind='attr: {firstAttribute: myValue, \"second-attribute\": true}'></div>";
        ko.applyBindings(model, testNode);
        expect(testNode.childNodes[0].getAttribute("firstAttribute")).toEqual("first value");
        expect(testNode.childNodes[0].getAttribute("second-attribute")).toEqual("true");
    });

    it('Should be able to set namespaced attribute values', function() {
        var model = { myValue: "first value" };
        testNode.innerHTML = [
            '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">',
                '<g>',
                    '<a data-bind="attr: { \'xlink:href\': myValue }">',
                        '<text>foo</text>',
                    '</a>',
                '</g>',
            '</svg>'
        ].join('');

        ko.applyBindings(model, testNode);

        var anchor = testNode.childNodes[0]/*svg*/.childNodes[0]/*g*/.childNodes[0]/*a*/;
        if (anchor && "getAttributeNode" in anchor) {
            var anchorAttribute = anchor.getAttributeNode('xlink:href');
            expect(anchorAttribute.value).toEqual('first value');
            if (anchorAttribute.namespaceURI) {
                expect(anchorAttribute.namespaceURI).toEqual('http://www.w3.org/1999/xlink');
            }
        }
    });

    it('Should be able to set \"name\" attribute, even on IE6-7', function() {
        var myValue = ko.observable("myName");
        testNode.innerHTML = "<input data-bind='attr: { name: myValue }' />";
        ko.applyBindings({ myValue: myValue }, testNode);
        expect(testNode.childNodes[0].name).toEqual("myName");
        if (testNode.childNodes[0].outerHTML) { // Old Firefox doesn't support outerHTML
            expect(testNode.childNodes[0].outerHTML).toMatch('name="?myName"?');
        }
        expect(testNode.childNodes[0].getAttribute("name")).toEqual("myName");

        // Also check we can remove it (which, for a name attribute, means setting it to an empty string)
        myValue(false);
        expect(testNode.childNodes[0].name).toEqual("");
        if (testNode.childNodes[0].outerHTML) { // Old Firefox doesn't support outerHTML
            expect(testNode.childNodes[0].outerHTML).toNotMatch('name="?([^">]+)');
        }
        expect(testNode.childNodes[0].getAttribute("name")).toEqual("");

        // Check that special characters are handled appropriately
        myValue("<A name with special &'\" chars>");
        expect(testNode.childNodes[0].name).toEqual("<A name with special &'\" chars>");
        if (testNode.childNodes[0].outerHTML) { // Old Firefox doesn't support outerHTML
            expect(testNode.childNodes[0].outerHTML).toMatch('name="?(<|&lt;)A name with special &amp;\'&quot; chars(>|&gt;)"?');
        }
        expect(testNode.childNodes[0].getAttribute("name")).toEqual("<A name with special &'\" chars>");
    });

    it('Should respond to changes in an observable value', function() {
        var model = { myprop : ko.observable("initial value") };
        testNode.innerHTML = "<div data-bind='attr: { someAttrib: myprop }'></div>";
        ko.applyBindings(model, testNode);
        expect(testNode.childNodes[0].getAttribute("someAttrib")).toEqual("initial value");

        // Change the observable; observe it reflected in the DOM
        model.myprop("new value");
        expect(testNode.childNodes[0].getAttribute("someAttrib")).toEqual("new value");
    });

    it('Should remove the attribute if the value is strictly false, null, or undefined', function() {
        var model = { myprop : ko.observable() };
        testNode.innerHTML = "<div data-bind='attr: { someAttrib: myprop }'></div>";
        ko.applyBindings(model, testNode);
        ko.utils.arrayForEach([false, null, undefined], function(testValue) {
            model.myprop("nonempty value");
            expect(testNode.childNodes[0].getAttribute("someAttrib")).toEqual("nonempty value");
            model.myprop(testValue);
            expect(testNode.childNodes[0].getAttribute("someAttrib")).toEqual(null);
        });
    });

    it('Should be able to set class attribute and access it using className property', function() {
        var model = { myprop : ko.observable("newClass") };
        testNode.innerHTML = "<div class='oldClass' data-bind=\"attr: {'class': myprop}\"></div>";
        expect(testNode.childNodes[0].className).toEqual("oldClass");
        ko.applyBindings(model, testNode);
        expect(testNode.childNodes[0].className).toEqual("newClass");
        // Should be able to clear class also
        model.myprop(undefined);
        expect(testNode.childNodes[0].className).toEqual("");
        expect(testNode.childNodes[0].getAttribute("class")).toEqual(null);
    });

    it('Should neutralize script-bearing URL schemes in URL attributes', function() {
        var url = ko.observable('javascript:alert(1)');
        testNode.innerHTML = "<a data-bind='attr: { href: url }'></a>";
        ko.applyBindings({ url: url }, testNode);
        expect(testNode.childNodes[0].getAttribute('href')).toEqual('unsafe:javascript:alert(1)');

        ko.utils.arrayForEach([
            '  JaVaScRiPt:alert(1)',
            'java\tscript:alert(1)',
            'java\nscript:alert(1)',
            '\u0001javascript:alert(1)',
            'vbscript:msgbox(1)',
            'data:text/html,<script>alert(1)</' + 'script>'
        ], function(testValue) {
            url(testValue);
            expect(testNode.childNodes[0].getAttribute('href')).toEqual('unsafe:' + testValue);
        });

        ko.utils.arrayForEach([
            'https://example.com/?q=javascript:alert(1)',
            '/relative/path',
            'data:image/png;base64,iVBORw0KGgo='
        ], function(testValue) {
            url(testValue);
            expect(testNode.childNodes[0].getAttribute('href')).toEqual(testValue);
        });
    });

    it('Should neutralize script-bearing URL schemes in other URL attributes, but not in non-URL attributes', function() {
        testNode.innerHTML = "<form data-bind='attr: { action: url, title: url }'><button data-bind='attr: { formaction: url }'></button></form>";
        ko.applyBindings({ url: 'javascript:alert(1)' }, testNode);
        expect(testNode.childNodes[0].getAttribute('action')).toEqual('unsafe:javascript:alert(1)');
        expect(testNode.childNodes[0].getAttribute('title')).toEqual('javascript:alert(1)');
        expect(testNode.childNodes[0].childNodes[0].getAttribute('formaction')).toEqual('unsafe:javascript:alert(1)');
    });
});
