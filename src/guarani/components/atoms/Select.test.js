import {Select} from './Select.js';

describe('Select', () => {
	it('renders options and groups, with the value selected', () => {
		document.body.innerHTML = Select({
			value: "b",
			"aria-label": "Letra",
			options: [{value: "a", text: "A"}, {label: "Grupo", options: [{value: "b", text: "B"}]}],
		});
		let select = document.querySelector("select");
		expect(select.value).toBe("b");
		expect(select.getAttribute("aria-label")).toBe("Letra");
		expect(select.querySelector("optgroup").label).toBe("Grupo");
	});
});
