import {Button} from './Button.js';

describe('Button', () => {
	const render = props => {
		document.body.innerHTML = Button(props);
		return document.body.firstElementChild;
	};

	it('renders a button with its text escaped', () => {
		let button = render({text: "<b>Hola</b>", variant: "dark", "data-id": 1, disabled: true, title: undefined});
		expect(button.outerHTML).toBe(`<button type="button" class="uh-button uh-button-dark" data-id="1" disabled=""><span>&lt;b&gt;Hola&lt;/b&gt;</span></button>`);
	});

	it('renders a link when it has an href', () => {
		let link = render({text: "Ir", href: "https://frba.utn.edu.ar/"});
		expect([link.tagName, link.target, link.rel]).toEqual(["A", "_blank", "noopener"]);
	});

	it('renders the icon', () => {
		expect(render({icon: "close", variant: "round", "aria-label": "Cerrar"}).querySelector("svg.uh-icon path")).not.toBeNull();
	});
});
