import {jest} from '@jest/globals';
import {PagesDataParser} from './PagesDataParser.js';
import {GuaraniBackendError, LoggedOutError, ProfileNotHandledError, RedirectedToHomeError} from './Errors.js';

import fs from "node:fs";
import path from "node:path";

const __dirname = import.meta.dirname;

describe('pagesDataParser.getStudentId', () => {
	let pagesDataParser = new PagesDataParser();

	beforeEach(() => {
		const inputFile = expect.getState().currentTestName.replaceAll(" ", "_") + '.html';
		document.body.innerHTML = fs.readFileSync(path.resolve(__dirname, './__fixtures__/', inputFile), 'utf8');
	});

	it('successful parsing', () => {
		let studentId = pagesDataParser.getStudentId();
		expect(studentId).toMatchSnapshot();
	});

	it('missing div', () => {
		expect(() => {
			pagesDataParser.getStudentId();
		}).toThrow();
	});
});

describe('pagesDataParser.fetchAjaxGETContents', () => {
	const URL = "/autogestion/grado/plan_estudio";
	let pagesDataParser;

	const fakeResponse = (status, body) => ({
		ok: status >= 200 && status < 300,
		status: status,
		text: () => Promise.resolve(typeof body === "string" ? body : JSON.stringify(body)),
	});
	const okResponse = body => fakeResponse(200, body);

	beforeEach(() => {
		pagesDataParser = new PagesDataParser();
		global.fetch = jest.fn();
	});

	it('fetches as ajax and returns the parsed response', async () => {
		let response = {cod: "1", cont: "<div>contents</div>"};
		fetch.mockResolvedValue(okResponse(response));

		await expect(pagesDataParser.fetchAjaxGETContents(URL)).resolves.toEqual(response);
		// This header is needed so that Guaraní's server returns a json payload.
		expect(fetch).toHaveBeenCalledWith(URL, {headers: {"X-Requested-With": "XMLHttpRequest"}});
	});

	it('caches responses by url', async () => {
		fetch.mockImplementation(async url => okResponse({cod: "1", cont: url}));

		await pagesDataParser.fetchAjaxGETContents(URL);
		await expect(pagesDataParser.fetchAjaxGETContents(URL)).resolves.toEqual({cod: "1", cont: URL});
		expect(fetch).toHaveBeenCalledTimes(1);

		await pagesDataParser.fetchAjaxGETContents("/autogestion/grado/calendario");
		expect(fetch).toHaveBeenCalledTimes(2);
	});

	it('does not use the cache when asked not to', async () => {
		fetch.mockResolvedValueOnce(okResponse({cod: "1", cont: "first"})).mockResolvedValueOnce(okResponse({cod: "1", cont: "second"}));

		await pagesDataParser.fetchAjaxGETContents(URL);
		await expect(pagesDataParser.fetchAjaxGETContents(URL, false)).resolves.toEqual({cod: "1", cont: "second"});
	});

	it('does not cache failed responses', async () => {
		fetch.mockResolvedValueOnce(okResponse({cod: "-1", cont: "error"})).mockResolvedValueOnce(okResponse({cod: "1", cont: "ok"}));

		await expect(pagesDataParser.fetchAjaxGETContents(URL)).rejects.toThrow(GuaraniBackendError);
		await expect(pagesDataParser.fetchAjaxGETContents(URL)).resolves.toEqual({cod: "1", cont: "ok"});
	});

	it('renames errors thrown by fetch with the method and url', async () => {
		fetch.mockRejectedValue(new TypeError("Failed to fetch"));
		await expect(pagesDataParser.fetchAjaxGETContents(URL)).rejects.toMatchObject({
			name: `TypeError(GET ${URL})`,
			message: "Failed to fetch",
		});
	});

	it('throws GuaraniBackendError on 500', async () => {
		fetch.mockResolvedValue(fakeResponse(500, "Internal Server Error"));
		await expect(pagesDataParser.fetchAjaxGETContents(URL)).rejects.toThrow(GuaraniBackendError);
	});

	it('throws an HttpError with the body on other unexpected statuses', async () => {
		fetch.mockResolvedValue(fakeResponse(404, "Not found"));
		await expect(pagesDataParser.fetchAjaxGETContents(URL)).rejects.toMatchObject({
			name: `HttpError(404 GET ${URL})`,
			message: "Got unexpected ResponseStatus: 404 - ResponseBody: Not found",
		});
	});

	describe('rate limiting', () => {
		beforeEach(() => {
			jest.useFakeTimers();
			jest.spyOn(console, 'warn').mockImplementation(() => {
			});
		});

		afterEach(() => {
			jest.useRealTimers();
			console.warn.mockRestore();
		});

		it('retries after 1 second on 429', async () => {
			fetch
				.mockResolvedValueOnce(fakeResponse(429, ""))
				.mockResolvedValueOnce(fakeResponse(429, ""))
				.mockResolvedValueOnce(okResponse({cod: "1", cont: "ok"}));

			let promise = pagesDataParser.fetchAjaxGETContents(URL);
			await jest.advanceTimersByTimeAsync(999);
			expect(fetch).toHaveBeenCalledTimes(1);
			await jest.advanceTimersByTimeAsync(1001);

			await expect(promise).resolves.toEqual({cod: "1", cont: "ok"});
			expect(fetch).toHaveBeenCalledTimes(3);
		});
	});

	it.each([
		["the login page is returned", {cod: "1", titulo: "Grado - Acceso", operacion: "acceso", cont: "<form></form>"}],
		["redirected to the login", {cod: "-2", cont: {url: "/autogestion/grado/acceso/login"}}],
	])('throws LoggedOutError when %s', async (_, response) => {
		fetch.mockResolvedValue(okResponse(response));
		await expect(pagesDataParser.fetchAjaxGETContents(URL)).rejects.toThrow(LoggedOutError);
	});

	it('throws RedirectedToHomeError when redirected to inicio_alumno', async () => {
		fetch.mockResolvedValue(okResponse({cod: "-2", cont: {url: "/autogestion/grado/inicio_alumno"}}));
		await expect(pagesDataParser.fetchAjaxGETContents(URL)).rejects.toThrow(RedirectedToHomeError);
	});

	it('throws ProfileNotHandledError when redirected to zona_comisiones', async () => {
		fetch.mockResolvedValue(okResponse({cod: "-2", cont: {url: "/autogestion/grado/zona_comisiones"}}));
		await expect(pagesDataParser.fetchAjaxGETContents(URL)).rejects.toThrow(ProfileNotHandledError);
	});

	it.each(["error", "Ha ocurrido un error."])('throws GuaraniBackendError when Guaraní returns "%s"', async (cont) => {
		fetch.mockResolvedValue(okResponse({cod: "-1", cont: cont}));
		await expect(pagesDataParser.fetchAjaxGETContents(URL)).rejects.toThrow(GuaraniBackendError);
	});

	it('throws with the response for any other cod', async () => {
		fetch.mockResolvedValue(okResponse({cod: "0", cont: "something"}));
		await expect(pagesDataParser.fetchAjaxGETContents(URL)).rejects.toThrow(
			`Invalid ajax contents for url GET:${URL}:. response: {"cod":"0","cont":"something"}`
		);
	});

	it('throws when the response is not json', async () => {
		fetch.mockResolvedValue(okResponse("<html>not json</html>"));
		await expect(pagesDataParser.fetchAjaxGETContents(URL)).rejects.toThrow(SyntaxError);
	});
});

describe('pagesDataParser.parseKollaSurveyForm', () => {
	let utils;
	let pagesDataParser;
	const parse = html => pagesDataParser.parseKollaSurveyForm(new DOMParser().parseFromString(html, "text/html"), html);

	beforeEach(() => {
		utils = {logHTML: jest.fn()};
		pagesDataParser = new PagesDataParser(utils);
	});

	it('ignores kolla db connection error as plain text', () => {
		const html = "No es posible realizar la conexión a la base.";
		expect(parse(html)).toEqual([]);
		expect(utils.logHTML).toHaveBeenCalledWith("KollaDBConnectionError", 100, html);
	});

	it('ignores kolla db connection error as html page', () => {
		const html = `<!DOCTYPE html><html><head><title>Error en la operación</title></head><body>
			<div class="alert alert-error"><p style="text-align: center;">No es posible realizar la conexión a la base.</p></div>
		</body></html>`;
		expect(parse(html)).toEqual([]);
		expect(utils.logHTML).toHaveBeenCalledWith("KollaDBConnectionError", 100, html);
	});

	it('removes 23 suffix from 7 chars class codes', () => {
		const html = `<html><body>
			<h2 class='formulario-titulo'>Instrumentación (230560) - ComisiÃ³n: Q505123</h2>
			<div class="encuesta">
				<h3 class="encuesta-titulo">ENCUESTA DOCENTE PRIMER CUATRIMESTRE 2026  </h3>
				<div class='encuesta-elemento'><h3>PEREZ JUAN (Adjunto (Responsable de Cátedra))</h3></div>
			</div>
		</body></html>`;
		expect(parse(html)).toEqual([{
			surveyKind: "DOCENTE",
			year: 2026,
			quarter: "1C",
			classCode: "Q5051",
			courseCode: "230560",
			professorName: "PEREZ JUAN",
			professorRole: "ADJUNTO",
			surveyFieldValues: [],
		}]);
	});
});
