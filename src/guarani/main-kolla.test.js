import {jest} from '@jest/globals';
import {readFileSync} from 'fs';

const initializeEmbrace = jest.fn();
jest.unstable_mockModule('../Embrace.js', () => ({initializeEmbrace}));

/**
 * main-kolla.js runs when imported (it is a content script), using the current document.
 */
describe('main-kolla startup', () => {
	let loadMainKolla = async html => {
		document.documentElement.innerHTML = html;
		await import('./main-kolla.js');
		await new Promise(resolve => setTimeout(resolve, 0)); // Let runAsync finish.
	};
	// Errors are logged to our backend, through the background script.
	let getLoggedErrors = () => chrome.runtime.sendMessage.mock.calls
		.map(([options]) => JSON.parse(options.body))
		.filter(body => body.error);

	beforeEach(() => {
		jest.resetModules(); // So that main-kolla.js runs again on each import.
		jest.spyOn(chrome.runtime, 'sendMessage').mockImplementation(async () => {
		});
		jest.spyOn(console, 'error').mockImplementation(() => {
		});
	});

	afterEach(() => {
		chrome.runtime.sendMessage.mockRestore();
		console.error.mockRestore();
	});

	it('does nothing in the kolla error page', async () => {
		await loadMainKolla(`<head><title>Error en la operación</title></head><body>
			<div class="alert alert-error"><p>No es posible realizar la conexión a la base.</p></div></body>`);
		expect(initializeEmbrace).not.toHaveBeenCalled();
		expect(getLoggedErrors()).toEqual([]);
	});

	it('logs an error with the HTML in an unknown page without the finish button', async () => {
		await loadMainKolla(`<head><title>Otra página</title></head><body><p>Something unknown</p></body>`);
		let errors = getLoggedErrors();
		expect(errors.length).toBe(1);
		expect(errors[0].method).toBe("mainKolla");
		expect(errors[0].message).toContain("Couldn't find btn-finalizar in kolla page");
		expect(errors[0].message).toContain("Something unknown");
	});

	it('subscribes to the finish button in a pending survey', async () => {
		jest.spyOn(HTMLElement.prototype, 'addEventListener');
		await loadMainKolla(readFileSync(new URL('./__fixtures__/kolla/survey_pending.html', import.meta.url), "latin1"));
		let calls = HTMLElement.prototype.addEventListener.mock.calls.slice();
		let targets = HTMLElement.prototype.addEventListener.mock.contexts.slice();
		HTMLElement.prototype.addEventListener.mockRestore();

		expect(getLoggedErrors()).toEqual([]);
		expect(targets.map(target => target.id)).toContain("btn-finalizar");
		expect(calls[targets.findIndex(target => target.id === "btn-finalizar")][0]).toBe("mousedown");
	});
});
