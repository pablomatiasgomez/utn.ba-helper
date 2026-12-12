import {jest} from '@jest/globals';

import fs from "node:fs";
import path from "node:path";

const __dirname = import.meta.dirname;
const fixture = name => JSON.parse(fs.readFileSync(path.resolve(__dirname, './__fixtures__/', name), 'utf8'));

// jsdom has no canvas, so Chart.js is mocked, keeping the config of each created chart.
const charts = [];
jest.unstable_mockModule('chart.js/auto', () => ({
	Chart: jest.fn(function (canvas, config) {
		charts.push({canvas, config});
	}),
}));
const {ProfessorsSearchCustomPage} = await import('./ProfessorsSearchCustomPage.js');

const PROFESSOR = "DOCENTE ANONIMO A";

describe('ProfessorsSearchCustomPage', () => {
	let container;
	let services;
	let page;
	let lastRunAsync; // runAsync does not return the promise, so we keep it to wait for it.

	beforeEach(() => {
		charts.length = 0;
		window.history.replaceState(null, "", "/autogestion/grado/?customPage=Buscar%20docentes");
		Element.prototype.scrollIntoView = jest.fn(); // Not implemented in jsdom
		document.body.innerHTML = `<div class="main"></div>`;
		container = document.querySelector(".main");
		services = {
			apiConnector: {
				searchProfessors: jest.fn(async () => fixture("professors-search.json")),
				getClassesForProfessor: jest.fn(async () => fixture("professor-class-schedules.json")),
				getProfessorSurveysAggregate: jest.fn(async () => fixture("professor-surveys.json")),
			},
			utils: {
				runAsync: jest.fn((name, fn) => lastRunAsync = Promise.resolve().then(fn)),
			},
		};
		page = new ProfessorsSearchCustomPage(container, services);
	});

	afterEach(() => {
		page.close();
		window.history.replaceState(null, "", "/");
	});

	const openProfessorFromUrl = async professorName => {
		window.history.replaceState(null, "", `/autogestion/grado/?customPage=Buscar%20docentes&professorName=${encodeURIComponent(professorName)}`);
		await page.init();
	};

	it('renders only the search box when no professor is selected', async () => {
		await page.init();
		expect(services.apiConnector.getClassesForProfessor).not.toHaveBeenCalled();
		expect(container.innerHTML).toMatchSnapshot();
	});

	it('renders the classes and surveys of the professor in the url', async () => {
		await openProfessorFromUrl(PROFESSOR);

		expect(services.apiConnector.getClassesForProfessor).toHaveBeenCalledWith(PROFESSOR, 0, 20);
		expect(services.apiConnector.getProfessorSurveysAggregate).toHaveBeenCalledWith(PROFESSOR);
		expect(container.querySelector(".professor-title").textContent).toBe(`Resultados para ${PROFESSOR}`);
		expect(container.innerHTML).toMatchSnapshot();
	});

	it('renders the classes of the professor, with links to each course and professor', async () => {
		await openProfessorFromUrl(PROFESSOR);

		let rows = Array.from(container.querySelectorAll("table")[1].querySelectorAll("tr"));
		expect(rows.length).toBe(5); // Header + 4 classes
		let firstRowCells = Array.from(rows[1].querySelectorAll("td")).map(td => td.textContent.trim());
		expect(firstRowCells.slice(0, 5)).toEqual(["2026", "A", "Planificacion y Control de la Produccion", "I4054", "CAMPUS"]);
		expect(rows[1].querySelector("td a").getAttribute("href")).toBe("/autogestion/grado/?customPage=Buscar%20cursos&courseCode=072528");
		// Professors without surveys (no overallScore) are shown without score nor link:
		expect(rows[1].querySelectorAll("li a").length).toBe(0);
	});

	it('renders each survey kind, DOCENTE first, with its chart, scores and comments', async () => {
		await openProfessorFromUrl(PROFESSOR);

		let surveyTitles = Array.from(container.querySelectorAll("h3")).map(h3 => h3.textContent).filter(text => text.startsWith("Encuesta"));
		expect(surveyTitles).toEqual(["Encuesta de tipo DOCENTE", "Encuesta de tipo AUXILIAR"]);

		expect(charts.length).toBe(2);
		expect(charts[0].canvas.closest(".historical-score-chart")).not.toBeNull();
		expect(charts[0].config.data.labels).toEqual([2023, 2024, 2025]);
		expect(charts[0].config.data.datasets).toEqual([{
			label: "Planificacion y Control de la Produccion (072528)",
			data: [78.27687776141384, 81.46520146520146, 73.53982300884955],
		}]);

		let percentageRows = Array.from(container.querySelectorAll(".percentage-questions")[0].querySelectorAll("tr"));
		expect(percentageRows.length).toBe(4); // Header + 3 questions
		expect(Array.from(percentageRows[1].querySelectorAll("td")).map(td => td.textContent)).toEqual(["¿Asiste regularmente a clases?", "89.59", "122"]);
		expect(container.querySelector(".overall-score").textContent).toBe("General: 83.84");
	});

	it('paints the chart background with the score color ranges', async () => {
		await openProfessorFromUrl(PROFESSOR);

		let plugin = charts[0].config.plugins.find(plugin => plugin.id === "backgroundColor");
		let fills = [];
		let ctx = {
			set fillStyle(color) {
				fills.push({color});
			},
			fillRect: (x, y, width, height) => Object.assign(fills[fills.length - 1], {x, y, width, height}),
		};
		plugin.beforeDraw({ctx, scales: {x: {left: 10, width: 200}, y: {top: 0, height: 100}}});

		expect(fills).toEqual([
			{color: "rgba(213, 28, 38, 0.1)", x: 10, y: 40, width: 200, height: 60}, // 0 to 60
			{color: "rgba(244, 210, 36, 0.1)", x: 10, y: 20, width: 200, height: 20}, // 60 to 80
			{color: "rgba(25, 177, 53, 0.1)", x: 10, y: 0, width: 200, height: 20}, // 80 to 100
		]);
	});

	it('renders survey comments as text, never as html', async () => {
		await openProfessorFromUrl(PROFESSOR);

		expect(container.querySelector(".text-questions img")).toBeNull();
		expect(container.querySelector(".text-questions b")).toBeNull();
		expect(container.querySelector(".text-questions").textContent).toContain(`"<b>no es html</b> & <img src=x onerror="alert(1)">"`);
	});

	it('renders the professor name from the url as text, never as html', async () => {
		await openProfessorFromUrl(`<img src=x onerror="alert(1)">`);

		expect(container.querySelector(".professor-title img")).toBeNull();
		expect(container.querySelector(".professor-title").textContent).toBe(`Resultados para <img src=x onerror="alert(1)">`);
	});

	it('searches professors with Enter and shows the data of the clicked one', async () => {
		await page.init();
		let input = container.querySelector(".search-section input");
		input.value = " anon ";
		input.dispatchEvent(new KeyboardEvent("keydown", {key: "Enter"}));
		await lastRunAsync;

		expect(services.apiConnector.searchProfessors).toHaveBeenCalledWith("anon");
		let rows = Array.from(container.querySelectorAll("table")[0].querySelectorAll("tr"));
		expect(rows.map(row => Array.from(row.children).map(cell => cell.textContent))).toEqual([
			["Profesor", "Cantidad de encuestas (total historico)", "Cantidad de cursos (total historico)"],
			["DOCENTE ANONIMO A", "220", "21"],
			["DOCENTE ANONIMO G", "183", "26"],
			["DOCENTE ANONIMO H", "183", "19"],
		]);

		rows[1].querySelector("a").click();
		await lastRunAsync;
		expect(services.apiConnector.getClassesForProfessor).toHaveBeenCalledWith(PROFESSOR, 0, 20);
		expect(services.apiConnector.getProfessorSurveysAggregate).toHaveBeenCalledWith(PROFESSOR);
	});

	it('does not search with less than 3 characters', async () => {
		await page.init();
		container.querySelector(".search-section input").value = "an";
		container.querySelector(".search-section a.btn").click();
		await lastRunAsync;
		expect(services.apiConnector.searchProfessors).not.toHaveBeenCalled();
	});
});
