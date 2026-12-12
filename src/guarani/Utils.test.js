import {jest} from '@jest/globals';
import {Utils} from './Utils.js';
import {LoggedOutError} from './Errors.js';

// runAsync does not return its promise, so we wait for pending promises/timers to settle.
const flush = () => new Promise(resolve => setTimeout(resolve, 0));

describe('Utils.runAsync', () => {
	let apiConnector;
	let utils;

	beforeEach(() => {
		apiConnector = {logMessage: jest.fn()};
		utils = new Utils(apiConnector);
		jest.spyOn(console, 'error').mockImplementation(() => {
		});
	});

	afterEach(() => {
		console.error.mockRestore();
	});

	it('runs sync and async functions without logging when they succeed', async () => {
		let syncFn = jest.fn();
		let asyncFn = jest.fn(async () => "ok");
		utils.runAsync("sync", syncFn);
		utils.runAsync("async", asyncFn);
		await flush();
		expect(syncFn).toHaveBeenCalled();
		expect(asyncFn).toHaveBeenCalled();
		expect(apiConnector.logMessage).not.toHaveBeenCalled();
	});

	it('logs errors thrown by sync and async functions to the api', async () => {
		utils.runAsync("sync", () => {
			throw new Error("sync failure");
		});
		utils.runAsync("async", async () => {
			throw new Error("async failure");
		});
		await flush();
		expect(apiConnector.logMessage).toHaveBeenCalledTimes(2);
		expect(apiConnector.logMessage).toHaveBeenCalledWith("sync", true, expect.stringContaining("Error: sync failure"));
		expect(apiConnector.logMessage).toHaveBeenCalledWith("async", true, expect.stringContaining("Error: async failure"));
	});

	it('does not log ignored errors', async () => {
		utils.runAsync("loggedOut", () => {
			throw new LoggedOutError();
		});
		await flush();
		expect(console.error).toHaveBeenCalled();
		expect(apiConnector.logMessage).not.toHaveBeenCalled();
	});

	it('skips the first 2 "Failed to fetch" errors', async () => {
		for (let i = 0; i < 3; i++) {
			utils.runAsync("fetch", () => {
				throw new TypeError("Failed to fetch");
			});
		}
		await flush();
		expect(apiConnector.logMessage).toHaveBeenCalledTimes(1);
	});
});

describe('Utils.logHTML', () => {
	let apiConnector;
	let utils;

	beforeEach(() => {
		apiConnector = {logMessage: jest.fn()};
		utils = new Utils(apiConnector);
	});

	it('logs the given html for 100% of users', () => {
		utils.logHTML("SomePage", 100, "<div>html</div>");
		expect(apiConnector.logMessage).toHaveBeenCalledWith("HTML log for SomePage", false, "HTML log for SomePage. HTML: <div>html</div>");
	});

	it('defaults to the current page html', () => {
		document.body.innerHTML = "<p>current page</p>";
		utils.logHTML("SomePage", 100);
		expect(apiConnector.logMessage.mock.lastCall[2]).toContain("<p>current page</p>");
	});

	it('does not log for 0% of users', () => {
		utils.logHTML("SomePage", 0, "<div>html</div>");
		expect(apiConnector.logMessage).not.toHaveBeenCalled();
	});
});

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
