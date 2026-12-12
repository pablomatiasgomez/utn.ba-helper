import {Utils} from './Utils.js';

describe('Utils.waitForElementToHide', () => {
	let utils = new Utils(null);

	// jsdom does not do layout, so offsetWidth/offsetHeight are always 0. Make them depend on the inline display style.
	let addLoadingDiv = () => {
		document.body.innerHTML = `<div id="loading_top">Loading...</div>`;
		let div = document.querySelector("#loading_top");
		for (let prop of ["offsetWidth", "offsetHeight"]) {
			Object.defineProperty(div, prop, {get: () => div.style.display === "none" ? 0 : 10});
		}
		return div;
	};

	it('resolves immediately when the element does not exist', async () => {
		document.body.innerHTML = "";
		await expect(utils.waitForElementToHide("#loading_top")).resolves.toBeUndefined();
	});

	it('resolves when the element gets hidden', async () => {
		let div = addLoadingDiv();
		let resolved = false;
		let promise = utils.waitForElementToHide("#loading_top").then(() => resolved = true);

		await Promise.resolve();
		expect(resolved).toBe(false);

		div.style.display = "none";
		await promise;
		expect(resolved).toBe(true);
	});

	it('resolves when the element gets removed', async () => {
		let div = addLoadingDiv();
		let promise = utils.waitForElementToHide("#loading_top");
		div.remove();
		await expect(promise).resolves.toBeUndefined();
	});
});
