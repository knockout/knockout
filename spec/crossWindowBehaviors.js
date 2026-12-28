describe('Cross-window support', function() {

    it('Should work in another window', function () {
        var win2 = window.open("blank.html", "_blank", "height=150,location=no,menubar=no,toolbar=no,width=250"),
            body2;

        if (win2) {
            this.after(function() {
                win2.close();
            });

            waitsFor(function () {
                return (win2.document && win2.document.readyState == 'complete' && (body2 = win2.document.body));
            }, 5000);

            // renderTemplate
            runs(function () {
                ko.setTemplateEngine(new dummyTemplateEngine({ someTemplate: "<div data-bind='text: text'></div>" }));
                ko.renderTemplate("someTemplate", { text: 'abc' }, null, body2);
                expect(body2.childNodes.length).toEqual(1);
                expect(body2).toContainHtml("<div>abc</div>");
                ko.cleanNode(body2);
            });

            // template/foreach binding
            runs(function () {
                ko.setTemplateEngine(new ko.nativeTemplateEngine());
                body2.innerHTML = "<div id='tmpl'><span data-bind='text: childProp'></span></div><div data-bind='template: {name: \"tmpl\", foreach: someItems}'></div>";
                var someItems = [
                    { childProp: 'first child' },
                    { childProp: 'second child' }
                ];
                ko.applyBindings({ someItems: someItems }, body2.childNodes[1]);
                expect(body2.childNodes[1]).toContainHtml('<span data-bind="text: childprop">first child</span><span data-bind="text: childprop">second child</span>');
                ko.cleanNode(body2);
            });

            // foreach binding
            runs(function () {
                body2.innerHTML = "<div data-bind='foreach: someItems'><span data-bind='text: childProp'></span></div>";
                var someItems = [
                    { childProp: 'first child' },
                    { childProp: 'second child' }
                ];
                ko.applyBindings({ someItems: someItems }, body2);
                expect(body2.childNodes[0]).toContainHtml('<span data-bind="text: childprop">first child</span><span data-bind="text: childprop">second child</span>');
                ko.cleanNode(body2);
            });

            // with binding
            runs(function () {
                var someItem = ko.observable(undefined);
                body2.innerHTML = "<div data-bind='with: someItem'><span data-bind='text: occasionallyExistentChildProp'></span></div>";
                ko.applyBindings({ someItem: someItem }, body2);

                // First it's not there
                expect(body2.childNodes[0].childNodes.length).toEqual(0);

                // Then it's there
                someItem({ occasionallyExistentChildProp: 'Child prop value' });
                expect(body2.childNodes[0].childNodes.length).toEqual(1);
                expect(body2.childNodes[0].childNodes[0]).toContainText("Child prop value");

                // Then it's gone again
                someItem(null);
                expect(body2.childNodes[0].childNodes.length).toEqual(0);
                ko.cleanNode(body2);
            });
        }
    });

    describe('Arrays from another window', function() {
        var frame;

        beforeEach(jasmine.prepareTestNode);
        beforeEach(function() {
            frame = document.body.appendChild(document.createElement('iframe'));
        });

        afterEach(function() {
            ko.removeNode(testNode);
            document.body.removeChild(frame);
        });

        it('Should check and update only the values in the bound array', function() {
            var values = ko.observableArray(new frame.contentWindow.Array('a', 'b'));
            testNode.innerHTML = "<input type='checkbox' value='a' data-bind='checked: values' />"
                              + "<input type='checkbox' value='c' data-bind='checked: values' />";
            ko.applyBindings({ values: values }, testNode);

            expect(testNode).toHaveCheckedStates([true, false]);
            ko.utils.triggerEvent(testNode.childNodes[0], 'click');
            expect(values()).toEqual(['b']);
            ko.utils.triggerEvent(testNode.childNodes[1], 'click');
            expect(values()).toEqual(['b', 'c']);
        });

        it('Should map array entries and respect custom toJSON functions', function() {
            var values = new frame.contentWindow.Array(ko.observable('a'), 'b');
            values.extra = 'ignored';
            var mapped = ko.toJS({ values: values }).values;
            expect(mapped instanceof Array).toEqual(true);
            expect(mapped.extra).toBeUndefined();
            expect(ko.utils.parseJson(ko.toJSON(values))).toEqual(['a', 'b']);

            values.toJSON = function() { return this.join('-'); };
            expect(ko.toJSON(values)).toEqual('"a-b"');
        });
    });
});
