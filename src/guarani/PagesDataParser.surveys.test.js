import {jest} from '@jest/globals';

import fs from "node:fs";
import path from "node:path";

const __dirname = import.meta.dirname;

const backgroundFetch = jest.fn();
jest.unstable_mockModule('../BackgroundMessaging.js', () => ({backgroundFetch}));
const {PagesDataParser} = await import('./PagesDataParser.js');

/**
 * Tests the parsing of kolla surveys, using a pending survey captured from kolla (anonymized: professor name and tokens).
 */
const SURVEY_PENDING_HTML = fs.readFileSync(path.resolve(__dirname, './__fixtures__/kolla/survey_pending.html'), 'utf8');
// Captured from a completed survey, with the professor, answers and ids replaced.
const SURVEY_READ_ONLY_HTML = fs.readFileSync(path.resolve(__dirname, './__fixtures__/kolla/survey_completed_read_only.html'), 'utf8');
const INICIO_ALUMNO = JSON.parse(fs.readFileSync(path.resolve(__dirname, './__fixtures__/guarani-responses/inicio_alumno.json'), 'utf8'));

const QUESTIONS_COUNT = 17;
const RADIO_QUESTIONS_COUNT = 14;
const EXPECTED_SURVEY = {
	surveyKind: "AUXILIAR",
	year: 2026,
	quarter: "2C",
	classCode: "V4573",
	courseCode: "231141",
	professorName: "DOCENTE ANONIMO A",
	professorRole: "AYUDANTE 1RA",
};

const parseDoc = html => new DOMParser().parseFromString(html, "text/html");

describe('PagesDataParser.parseKollaSurveyForm with a captured survey', () => {
	let pagesDataParser = new PagesDataParser({logHTML: jest.fn()});

	it('parses the survey of a pending form, without answers', () => {
		let surveys = pagesDataParser.parseKollaSurveyForm(parseDoc(SURVEY_PENDING_HTML), SURVEY_PENDING_HTML);
		expect(surveys).toHaveLength(1);
		expect(surveys[0]).toMatchObject(EXPECTED_SURVEY);
		expect(surveys[0].surveyFieldValues).toHaveLength(QUESTIONS_COUNT);
		expect(surveys[0].surveyFieldValues.every(field => field.value === null)).toBe(true);
		expect(surveys[0].surveyFieldValues[0].question).toBe("¿El auxiliar asiste regularmente a las clases teóricas y prácticas?");
		expect(surveys[0].surveyFieldValues[16].question).toBe("Realice las observaciones que crea conveniente.");
	});

	it('parses the answers of a completed form, as done when the user submits it', () => {
		let doc = parseDoc(SURVEY_PENDING_HTML);
		let groups = Array.from(doc.querySelectorAll(".encuesta .panel-info .panel-body .form-group"));
		// Radios are ordered from 100% to 10%, and the last one is "No opina": answer each question with a different option.
		groups.slice(0, RADIO_QUESTIONS_COUNT).forEach((group, i) => group.querySelectorAll("input[type=radio]")[i % 11].checked = true);
		groups[RADIO_QUESTIONS_COUNT].querySelector("textarea").value = "Explica muy bien <b>los</b> prácticos";
		// The other two textareas are left empty.

		let [survey] = pagesDataParser.parseKollaSurveyForm(doc, SURVEY_PENDING_HTML);
		expect(survey).toMatchObject(EXPECTED_SURVEY);
		expect(survey.surveyFieldValues.map(field => field.value)).toEqual([
			100, 90, 80, 70, 60, 50, 40, 30, 20, 10, null /* No opina */, 100, 90, 80,
			"Explica muy bien <b>los</b> prácticos", null, null,
		]);
	});

	it('returns no surveys when the form was already completed', () => {
		let doc = parseDoc(SURVEY_PENDING_HTML);
		doc.body.insertAdjacentHTML("afterbegin", `<div class="alert alert-success">La encuesta 'Operaciones Unitarias I (231141) - Comisión: V4573' ya ha sido respondida.</div>`);
		expect(pagesDataParser.parseKollaSurveyForm(doc, SURVEY_PENDING_HTML)).toEqual([]);
	});
});

describe('PagesDataParser with a completed survey that is shown as read only', () => {
	let pagesDataParser = new PagesDataParser({logHTML: jest.fn()});

	it('detects it as read only, but not as completed', () => {
		let doc = parseDoc(SURVEY_READ_ONLY_HTML);
		expect(pagesDataParser.kollaSurveyFormReadOnly(doc)).toBe(true);
		expect(pagesDataParser.kollaSurveyFormCompleted(doc)).toBe(false);
	});

	it('does not detect other forms as read only', () => {
		let withEnabledField = parseDoc(SURVEY_READ_ONLY_HTML);
		withEnabledField.querySelector("#formulario textarea").removeAttribute("disabled");
		expect(pagesDataParser.kollaSurveyFormReadOnly(withEnabledField)).toBe(false);

		let withFinishButton = parseDoc(SURVEY_READ_ONLY_HTML);
		withFinishButton.querySelector("#formulario").insertAdjacentHTML("beforeend", `<button id="btn-finalizar">Finalizar</button>`);
		expect(pagesDataParser.kollaSurveyFormReadOnly(withFinishButton)).toBe(false);

		expect(pagesDataParser.kollaSurveyFormReadOnly(parseDoc(SURVEY_PENDING_HTML))).toBe(false);
	});

	it('does not detect the message of a completed survey as read only', () => {
		let doc = parseDoc(`<div class="alert alert-success">Gracias por completar la encuesta.</div>`);
		expect(pagesDataParser.kollaSurveyFormCompleted(doc)).toBe(true);
		expect(pagesDataParser.kollaSurveyFormReadOnly(doc)).toBe(false);
	});

	it('still parses its course, professor and answers', () => {
		let surveys = pagesDataParser.parseKollaSurveyForm(parseDoc(SURVEY_READ_ONLY_HTML), SURVEY_READ_ONLY_HTML);
		expect(surveys).toHaveLength(1);
		expect(surveys[0]).toMatchObject({
			surveyKind: "DOCENTE",
			year: 2026,
			quarter: "A",
			classCode: "K2099",
			courseCode: "082026",
			professorName: "DOCENTE ANONIMO H",
			professorRole: "ADJUNTO",
		});
		expect(surveys[0].surveyFieldValues).toHaveLength(26);
		expect(surveys[0].surveyFieldValues[0]).toEqual({question: "¿Asiste regularmente a clases?", value: 100});
		expect(surveys[0].surveyFieldValues.map(field => field.value)).toContain("Respuesta de ejemplo");
	});
});

describe('PagesDataParser.parseKollaSurveyForm with surveys recorded in 2021', () => {
	// Pending surveys recorded in 2021 (anonymized: professor names and tokens), to cover other survey kinds, periods and roles.
	const readSurvey = name => fs.readFileSync(path.resolve(__dirname, './__fixtures__/kolla/', name), 'utf8');
	let pagesDataParser = new PagesDataParser({logHTML: jest.fn()});

	const docente = {surveyKind: "DOCENTE", year: 2021};
	const auxiliar = {surveyKind: "AUXILIAR", year: 2021};
	it.each([
		["survey_2021_1C_two_professors.html", 26, [
			{...docente, quarter: "1C", classCode: "K4053", courseCode: "082029", professorName: "DOCENTE ANONIMO B", professorRole: "TITULAR"},
			{...docente, quarter: "1C", classCode: "K4053", courseCode: "082029", professorName: "DOCENTE ANONIMO C", professorRole: "TITULAR"},
		]],
		["survey_2021_1C_adjunto.html", 26, [
			{...docente, quarter: "1C", classCode: "K5054", courseCode: "082039", professorName: "DOCENTE ANONIMO D", professorRole: "ADJUNTO"},
		]],
		["survey_2021_A_two_auxiliares.html", 17, [
			{...auxiliar, quarter: "A", classCode: "R1023", courseCode: "950452", professorName: "DOCENTE ANONIMO E", professorRole: "AYUDANTE 2DA"},
			{...auxiliar, quarter: "A", classCode: "R1023", courseCode: "950452", professorName: "DOCENTE ANONIMO F", professorRole: "AYUDANTE 1RA"},
		]],
		["survey_2021_A_responsable_de_catedra.html", 26, [
			{...docente, quarter: "A", classCode: "Z2052", courseCode: "950606", professorName: "DOCENTE ANONIMO G", professorRole: "TITULAR"},
		]],
	])('parses %s', (name, questionsCount, expectedSurveys) => {
		let html = readSurvey(name);
		let surveys = pagesDataParser.parseKollaSurveyForm(parseDoc(html), html);
		expect(surveys.map(({surveyFieldValues, ...survey}) => survey)).toEqual(expectedSurveys);
		surveys.forEach(survey => {
			expect(survey.surveyFieldValues).toHaveLength(questionsCount);
			expect(survey.surveyFieldValues.every(field => field.question && field.value === null)).toBe(true);
		});
	});
});

describe('PagesDataParser.getProfessorClassesFromSurveys with a pending survey', () => {
	// Synthetic Guaraní responses: the captured inicio_alumno had no pending surveys, so one link is added to the list,
	// and the survey page returns the iframe pointing to the captured kolla form.
	const SURVEY_URL = "https://guarani.frba.utn.edu.ar/autogestion/grado/encuestas_kolla/index/12345";
	const KOLLA_URL = "https://kolla.frba.utn.edu.ar/?ai=kolla||40000112&tm=1&h=53&t=TOKEN";
	const inicioWithPendingSurvey = () => {
		let inicio = JSON.parse(JSON.stringify(INICIO_ALUMNO));
		let emptyList = `<div class=\\"alert alert-warning text-center text-warning\\">No hay encuestas pendientes para completar<\\/div>`;
		if (!inicio.cont.includes(emptyList)) throw new Error("Empty surveys list not found in fixture");
		inicio.cont = inicio.cont.replace(emptyList, `<li><a href=\\"${SURVEY_URL.replaceAll("/", "\\/")}\\">Operaciones Unitarias I<\\/a><\\/li>`);
		return inicio;
	};
	const okResponse = body => ({ok: true, status: 200, text: async () => JSON.stringify(body)});

	let pagesDataParser;
	beforeEach(() => {
		global.fetch = jest.fn(async url => {
			if (url === "/autogestion/grado/inicio_alumno") return okResponse(inicioWithPendingSurvey());
			if (url === `${SURVEY_URL}?terminos_condiciones=true`) return okResponse({cod: "1", cont: `<div><iframe src="${KOLLA_URL}"></iframe></div>`});
			throw new Error(`Unexpected fetch ${url}`);
		});
		backgroundFetch.mockResolvedValue(SURVEY_PENDING_HTML);
		pagesDataParser = new PagesDataParser({logHTML: jest.fn()});
	});

	it('returns the professor class of each pending survey', async () => {
		await expect(pagesDataParser.getProfessorClassesFromSurveys()).resolves.toEqual([{
			year: 2026,
			quarter: "2C",
			classCode: "V4573",
			courseCode: "231141",
			professors: [{name: "DOCENTE ANONIMO A", kind: "AUXILIAR", role: "AYUDANTE 1RA"}],
		}]);
		expect(backgroundFetch).toHaveBeenCalledWith({url: KOLLA_URL});
	});

	it('throws when the survey page does not have the kolla iframe', async () => {
		fetch.mockImplementation(async url => url.includes("inicio_alumno") ? okResponse(inicioWithPendingSurvey()) : okResponse({cod: "1", cont: "<div></div>"}));
		await expect(pagesDataParser.getProfessorClassesFromSurveys()).rejects.toThrow(`Could not get kolla url for siuUrl: ${SURVEY_URL}?terminos_condiciones=true`);
	});
});
