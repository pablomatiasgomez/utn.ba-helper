import {jest} from '@jest/globals';
import {readFileSync} from 'fs';

const initializeEmbrace = jest.fn();
jest.unstable_mockModule('../Embrace.js', () => ({initializeEmbrace}));
const log = {message: jest.fn(), logException: jest.fn()};
jest.unstable_mockModule('@embrace-io/web-sdk', () => ({log}));

/**
 * main-kolla.js runs when imported (it is a content script), using the current document.
 */
describe('main-kolla startup', () => {
	const SURVEY_URL = "/?ai=kolla||40000112&tm=1&h=53&t=TOKEN";
	// Captured from a completed survey, with the professor, answers and ids replaced.
	const READ_ONLY_SURVEY = readFileSync(new URL('./__fixtures__/kolla/survey_completed_read_only.html', import.meta.url), "utf8");

	let loadMainKolla = async (html, url = SURVEY_URL) => {
		window.history.replaceState(null, "", url);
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

	it('does nothing in the login page, which does not have a survey token in the url', async () => {
		await loadMainKolla(`<head><title>Kolla - Autentificación de Usuarios</title></head><body></body>`, "/");
		expect(initializeEmbrace).not.toHaveBeenCalled();
		expect(getLoggedErrors()).toEqual([]);
	});

	it('logs an error with the title and url, but not the HTML, in an unknown page without the finish button', async () => {
		await loadMainKolla(`<head><title>Otra página</title></head><body><p>Something unknown</p></body>`);
		let errors = getLoggedErrors();
		expect(errors.length).toBe(1);
		expect(errors[0].method).toBe("mainKolla");
		expect(errors[0].message).toContain("Couldn't find btn-finalizar in kolla page");
		expect(errors[0].message).toContain("Title: Otra página.");
		expect(errors[0].message).toContain(`Url: ${window.location.origin}${SURVEY_URL}`);
		expect(errors[0].message).not.toContain("Something unknown");
	});

	let expectExitingCompletedSurvey = reason => {
		expect(getLoggedErrors()).toEqual([]);
		expect(log.message.mock.calls).toEqual([
			["Exiting completed kolla survey", "info", {attributes: {location_href: window.location.href, reason: reason}}],
		]);
	};

	it('exits in a completed survey that shows a message', async () => {
		await loadMainKolla(`<head></head><body><div class="alert alert-success">Gracias por completar la encuesta.</div></body>`);
		expectExitingCompletedSurvey("message");
	});

	it('exits in a completed survey that is shown as read only', async () => {
		await loadMainKolla(READ_ONLY_SURVEY);
		expectExitingCompletedSurvey("read_only");
	});

	it('logs an error in a survey without the finish button that still has enabled fields', async () => {
		let doc = new DOMParser().parseFromString(READ_ONLY_SURVEY, "text/html");
		doc.querySelector("#formulario textarea").removeAttribute("disabled");
		await loadMainKolla(doc.documentElement.innerHTML);
		expect(getLoggedErrors().length).toBe(1);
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
