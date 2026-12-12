import {addPoweredByUTNBAHelper, removePoweredByUTNBAHelper} from './PoweredByBanner.js';

describe('PoweredByBanner', () => {
	beforeEach(() => {
		document.body.innerHTML = `<div class="row-fluid"><ul class="user-navbar"></ul></div>`;
	});

	it('adds the banner once, at the start of the navbar row', () => {
		addPoweredByUTNBAHelper();
		addPoweredByUTNBAHelper();
		let banners = document.querySelectorAll(".powered-by-utnba-helper");
		expect(banners.length).toBe(1);
		expect(document.querySelector(".row-fluid").firstElementChild).toBe(banners[0]);
		expect(banners[0].getAttribute("target")).toBe("_blank");
	});

	it('removes the banner', () => {
		addPoweredByUTNBAHelper();
		removePoweredByUTNBAHelper();
		expect(document.querySelector(".powered-by-utnba-helper")).toBeNull();
	});

	it('does nothing when removing a banner that is not there', () => {
		expect(() => removePoweredByUTNBAHelper()).not.toThrow();
	});
});
