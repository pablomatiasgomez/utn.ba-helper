import {jest} from '@jest/globals';

const initializeEmbrace = jest.fn();
jest.unstable_mockModule('../Embrace.js', () => ({initializeEmbrace}));

/**
 * main.js runs when imported (it is a content script), so we only check here whether it starts or not.
 */
describe('main startup', () => {
	beforeEach(() => {
		jest.resetModules(); // So that main.js runs again on each import.
		window.history.replaceState(null, "", "/autogestion/grado/noticias");
	});

	it('does nothing in the maintenance page', async () => {
		document.title = "Sitio en Mantenimiento";
		await import('./main.js');
		expect(initializeEmbrace).not.toHaveBeenCalled();
	});

	it('starts in any other page', async () => {
		document.title = "Grado - Noticias";
		await import('./main.js');
		expect(initializeEmbrace).toHaveBeenCalledTimes(1);
	});

	it('logs the errors from foreground.js with the title and path of the page', async () => {
		jest.spyOn(console, 'error').mockImplementation(() => {
		});
		let sendMessage = jest.spyOn(chrome.runtime, 'sendMessage').mockImplementation(async () => {
		});
		document.title = "Grado - Noticias";
		await import('./main.js');
		window.dispatchEvent(new CustomEvent("__utn_ba_event_foreground_error", {
			detail: JSON.stringify({
				name: "kernelEvents",
				errorName: "ReferenceError",
				message: "kernel is not defined",
				stack: "ReferenceError: kernel is not defined\n    at foreground.js:1:1",
			}),
		}));
		await new Promise(resolve => setTimeout(resolve, 0)); // Let runAsync finish.

		let foregroundErrors = sendMessage.mock.calls
			.map(([options]) => JSON.parse(options.body))
			.filter(body => body.method === "foreground");
		expect(foregroundErrors[0]).toEqual({
			method: "foreground",
			error: true,
			message: "ReferenceError [foreground.kernelEvents]: kernel is not defined. Title: Grado - Noticias. Path: /autogestion/grado/noticias\n" +
				"ReferenceError: kernel is not defined\n    at foreground.js:1:1",
		});

		sendMessage.mockRestore();
		console.error.mockRestore();
	});
});
