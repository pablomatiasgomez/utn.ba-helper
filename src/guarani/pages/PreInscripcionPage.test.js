import {jest} from '@jest/globals';
import {PreInscripcionPage} from './PreInscripcionPage.js';
import {PagesDataParser} from '../PagesDataParser.js';

import fs from "node:fs";
import path from "node:path";

const __dirname = import.meta.dirname;

/**
 * Uses the `elegir_materia` responses recorded during the 2022 2C pre-inscripción (only the csrf and actividad tokens were
 * replaced). The response `cont` is what Guaraní renders in the page, and `agenda.comisiones` is what the page fetches again.
 */
const fixture = name => JSON.parse(fs.readFileSync(path.resolve(__dirname, './__fixtures__/', name), 'utf8'));
const FISICA_II = fixture("preInscripcionPage.950606_2022_2C.json");
const CIBERSEGURIDAD = fixture("preInscripcionPage.082116_2022_2C.json");

// Made up previous professors, keyed by the class code of each requested class schedule.
const PREVIOUS_PROFESSORS = {
	"Z2521": {
		"2020": {"Z2051": [{name: "DOCENTE ANONIMO A", kind: "DOCENTE", role: "TITULAR", overallScore: 85}]},
		"2021": {
			"Z2052": [{name: "DOCENTE ANONIMO A", kind: "DOCENTE", role: "TITULAR", overallScore: 85}, {name: "DOCENTE ANONIMO B", kind: "AUXILIAR", role: "AYUDANTE 1RA"}],
			"Z2051": [{name: "DOCENTE ANONIMO C", kind: "DOCENTE", role: "ADJUNTO", overallScore: 55}],
		},
	},
	"Z2522": {"2021": {"Z2053": [{name: "DOCENTE ANONIMO D", kind: "DOCENTE", role: "ASOCIADO", overallScore: 70}]}},
};

describe('preInscripcionPage', () => {
	let pagesDataParser;
	let utils;
	let apiConnector;
	let preInscripcionPage;
	let runAsyncPromises;

	const renderPage = response => document.body.innerHTML = response.cont;
	const options = () => Array.from(document.querySelectorAll("#comision option"));
	const rows = () => Array.from(document.querySelectorAll(".utnba-helper .previous-professors tbody tr[data-option-id]"));
	const filterOptions = () => Array.from(document.querySelectorAll(".utnba-helper .filter")).map(filter => Array.from(filter.querySelectorAll("input")).map(input => input.value));
	const waitForRunAsync = () => Promise.all(runAsyncPromises);

	const init = async response => {
		renderPage(response);
		jest.spyOn(pagesDataParser, "fetchAjaxGETContents").mockResolvedValue(response);
		preInscripcionPage = new PreInscripcionPage(pagesDataParser, utils, apiConnector);
		await preInscripcionPage.init();
		await waitForRunAsync();
	};

	beforeEach(() => {
		runAsyncPromises = [];
		pagesDataParser = new PagesDataParser();
		utils = {
			runAsync: jest.fn((name, fn) => {
				let promise = Promise.resolve().then(fn);
				runAsyncPromises.push(promise);
				return promise;
			}),
		};
		apiConnector = {
			getPreviousProfessors: jest.fn(async request => request.map(classSchedule => PREVIOUS_PROFESSORS[classSchedule.classCode] || {})),
		};
	});

	afterEach(() => {
		preInscripcionPage?.close();
		preInscripcionPage = null;
		document.body.innerHTML = "";
	});

	it('renders the previous professors table and filters', async () => {
		await init(FISICA_II);
		expect(document.querySelector("#insc_alternativas").innerHTML).toMatchSnapshot();
	});

	it('fetches the course alternatives without cache, from the current page', async () => {
		await init(FISICA_II);
		expect(pagesDataParser.fetchAjaxGETContents).toHaveBeenCalledWith(location.href, false);
	});

	it('requests the previous professors of each class schedule', async () => {
		await init(CIBERSEGURIDAD);
		expect(apiConnector.getPreviousProfessors).toHaveBeenCalledWith([
			{year: 2022, quarter: "2C", classCode: "K3511", courseCode: "082116", branch: "AULA_VIRTUAL", schedules: [{day: "SATURDAY", shift: "MORNING", firstHour: 2, lastHour: 5}]},
			{year: 2022, quarter: "2C", classCode: "K3552", courseCode: "082116", branch: "AULA_VIRTUAL", schedules: [{day: "THURSDAY", shift: "NIGHT", firstHour: 1, lastHour: 4}]},
			{year: 2022, quarter: "2C", classCode: "K3551", courseCode: "082116", branch: "AULA_VIRTUAL", schedules: [{day: "MONDAY", shift: "NIGHT", firstHour: 1, lastHour: 4}]},
		]);
	});

	it('adds an id and the class code to each option, to match it with the table rows', async () => {
		await init(CIBERSEGURIDAD);
		expect(options().map(option => [option.getAttribute("data-option-id"), option.textContent.replace(/\s+/g, " ").trim()])).toEqual([
			[null, "Seleccionar una comision"],
			["1", "(1) | Virtual | Sa(m) 09:15 a 12:30 | 2022 2do Cuatrimestre | K3511"],
			["2", "(2) | Virtual | Ju(n) 19:00 a 22:15 | 2022 2do Cuatrimestre | K3552"],
			["3", "(3) | Virtual | Lu(n) 19:00 a 22:15 | 2022 2do Cuatrimestre | K3551"],
		]);
		expect(rows().map(row => row.getAttribute("data-option-id"))).toEqual(["1", "2", "3"]);
	});

	it('shows the previous professors by year (newest first) and class code', async () => {
		await init(FISICA_II);
		let years = rows()[0].querySelectorAll(":scope > td:nth-child(3) > ul > li");
		expect(Array.from(years).map(li => li.firstChild.textContent)).toEqual(["2021", "2020"]);
		let classes = years[0].querySelectorAll(":scope > ul > li");
		expect(Array.from(classes).map(li => li.firstChild.textContent)).toEqual(["Z2051", "Z2052"]);
		// Professors with surveys link to their results, the ones without are shown as plain text.
		expect(classes[1].querySelector("a").textContent).toBe("DOCENTE ANONIMO A");
		expect(classes[1].querySelectorAll("li")[1].textContent).toBe("DOCENTE ANONIMO B (AYUDANTE 1RA)");
		// Classes without previous professors have an empty list.
		expect(rows()[2].querySelector("td:nth-child(3)").textContent).toBe("");
	});

	it('adds a filter option for each branch, period and day/shift, sorted by day and shift', async () => {
		await init(FISICA_II);
		expect(filterOptions()).toEqual([
			["Sede Campus", "Virtual"],
			["2022 2do Cuatrimestre"],
			["Lu(m)", "Lu(t)", "Lu(n)", "Ma(m)", "Ma(t)", "Ma(n)", "Mi(m)", "Mi(t)", "Mi(n)", "Ju(m)", "Ju(t)", "Ju(n)", "Vi(m)", "Vi(n)"],
		]);
		expect(document.querySelectorAll(".utnba-helper .filter input:checked")).toHaveLength(17);
	});

	it('hides the options and rows that do not match the filters', async () => {
		await init(FISICA_II);
		document.querySelector(".utnba-helper .filter input[value='Virtual']").checked = false;
		["Ma(n)", "Ju(n)", "Vi(n)"].forEach(value => document.querySelector(`.utnba-helper .filter input[value='${value}']`).checked = false);
		document.querySelector("#comision").value = options()[3].value;
		document.querySelector(".utnba-helper .filters a").click();
		await waitForRunAsync();

		let visibleOptions = options().filter(option => !option.hidden).map(option => option.textContent.split("|").pop().trim());
		// Only Sede Campus options, except Z2571 (Ma(n), Ju(n)) and Z2574 (Ma(n), Vi(n)).
		// An option is visible if any of its days matches: unchecking only Ma(n) would keep both of them visible.
		expect(visibleOptions).toEqual(["Seleccionar una comision", "Z2521", "Z2522", "Z2542"]);
		expect(rows().filter(row => !row.hidden).map(row => row.getAttribute("data-option-id"))).toEqual(["1", "2", "6"]);
		// The first option is selected again, so a hidden option cannot stay selected.
		expect(document.querySelector("#comision").value).toBe("nopar0");
	});

	it('does nothing when there is no alternatives combo (e.g. an alternative was already selected)', async () => {
		let response = {...FISICA_II, cont: FISICA_II.cont.replace('class="inscripcion-alternativa"', 'class="other"')};
		await init(response);
		expect(document.querySelector(".utnba-helper")).toBeNull();
		expect(pagesDataParser.fetchAjaxGETContents).not.toHaveBeenCalled();
	});

	it('fails when the response does not have the course alternatives', async () => {
		renderPage(FISICA_II);
		jest.spyOn(pagesDataParser, "fetchAjaxGETContents").mockResolvedValue({cod: "1", cont: ""});
		preInscripcionPage = new PreInscripcionPage(pagesDataParser, utils, apiConnector);
		await preInscripcionPage.init();
		await expect(runAsyncPromises[0]).rejects.toThrow(`Missing course alternatives for ${location.href}`);
	});

	describe('Guaraní events', () => {
		// Guaraní re-renders the combo after these events, so the page is rendered again before dispatching them.
		it.each([
			"comision_preinscripta",
			"comision_despreinscripta",
		])('adds the table again on %s', async eventName => {
			await init(CIBERSEGURIDAD);
			renderPage(CIBERSEGURIDAD);
			window.dispatchEvent(new Event(`__utn_ba_event_${eventName}`));
			await waitForRunAsync();
			expect(pagesDataParser.fetchAjaxGETContents).toHaveBeenCalledTimes(2);
			expect(document.querySelectorAll(".utnba-helper")).toHaveLength(1);
			expect(rows()).toHaveLength(3);
		});

		it('adds the table again 500ms after setear_comisiones_insc_alternativa', async () => {
			await init(CIBERSEGURIDAD);
			jest.useFakeTimers();
			try {
				renderPage(CIBERSEGURIDAD);
				window.dispatchEvent(new Event("__utn_ba_event_setear_comisiones_insc_alternativa"));
				jest.advanceTimersByTime(499);
				expect(document.querySelector(".utnba-helper")).toBeNull();
				jest.advanceTimersByTime(1);
				expect(document.querySelector(".utnba-helper")).not.toBeNull();
			} finally {
				jest.useRealTimers();
			}
			await waitForRunAsync();
			expect(rows()).toHaveLength(3);
		});

		it('stops listening to the events on close', async () => {
			await init(CIBERSEGURIDAD);
			preInscripcionPage.close();
			jest.useFakeTimers();
			try {
				["comision_preinscripta", "comision_despreinscripta", "setear_comisiones_insc_alternativa"]
					.forEach(eventName => window.dispatchEvent(new Event(`__utn_ba_event_${eventName}`)));
				jest.advanceTimersByTime(500);
			} finally {
				jest.useRealTimers();
			}
			expect(pagesDataParser.fetchAjaxGETContents).toHaveBeenCalledTimes(1);
		});
	});
});
