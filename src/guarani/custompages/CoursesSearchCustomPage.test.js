import {jest} from '@jest/globals';
import {CoursesSearchCustomPage} from './CoursesSearchCustomPage.js';

import fs from "node:fs";
import path from "node:path";

const __dirname = import.meta.dirname;
const fixture = name => JSON.parse(fs.readFileSync(path.resolve(__dirname, './__fixtures__/', name), 'utf8'));

describe('CoursesSearchCustomPage', () => {
	let container;
	let services;
	let page;
	let lastRunAsync; // runAsync does not return the promise, so we keep it to wait for it.

	beforeEach(() => {
		window.history.replaceState(null, "", "/autogestion/grado/?customPage=Buscar%20cursos");
		Element.prototype.scrollIntoView = jest.fn(); // Not implemented in jsdom
		document.body.innerHTML = `<div class="main"></div>`;
		container = document.querySelector(".main");
		services = {
			apiConnector: {
				searchCourses: jest.fn(async () => fixture("courses-search.json")),
				getClassesForCourse: jest.fn(async () => fixture("course-class-schedules.json")),
			},
			utils: {
				runAsync: jest.fn((name, fn) => lastRunAsync = Promise.resolve().then(fn)),
			},
		};
		page = new CoursesSearchCustomPage(container, services);
	});

	afterEach(() => {
		page.close();
		window.history.replaceState(null, "", "/");
	});

	const search = async query => {
		container.querySelector(".search-section input").value = query;
		container.querySelector(".search-section a.btn").click();
		await lastRunAsync;
	};
	const tableRows = index => Array.from(container.querySelectorAll("table")[index].querySelectorAll("tr"));

	it('renders only the search box when no course is selected', async () => {
		await page.init();
		expect(services.apiConnector.getClassesForCourse).not.toHaveBeenCalled();
		expect(container.innerHTML).toMatchSnapshot();
	});

	it('renders the classes of the course in the url', async () => {
		window.history.replaceState(null, "", "/autogestion/grado/?customPage=Buscar%20cursos&courseCode=950226");
		await page.init();

		expect(services.apiConnector.getClassesForCourse).toHaveBeenCalledWith("950226", 0, 15);
		expect(container.querySelectorAll("h2")[1].textContent).toBe("Resultados para 950226");
		let rows = tableRows(1);
		// Header + 5 classes + "Ver mas resultados" (hidden, as there are less results than the page size).
		expect(rows.length).toBe(7);
		expect(rows[6].style.display).toBe("none");
		// Separators between years
		expect(rows.map(row => row.className)).toEqual(["", "", "top-border", "", "top-border", "", ""]);
		// A class without branch nor schedules:
		expect(Array.from(rows[5].querySelectorAll("td")).slice(3, 5).map(td => td.textContent)).toEqual(["-", "-"]);
		expect(container.innerHTML).toMatchSnapshot();
	});

	it('searches when pressing Enter', async () => {
		await page.init();
		let input = container.querySelector(".search-section input");
		input.value = "analisis";
		input.dispatchEvent(new KeyboardEvent("keydown", {key: "Enter"}));
		await lastRunAsync;
		expect(services.apiConnector.searchCourses).toHaveBeenCalledWith("analisis");
	});

	it('does not search with less than 3 characters', async () => {
		await page.init();
		await search("an");
		expect(services.apiConnector.searchCourses).not.toHaveBeenCalled();
	});

	it('searches courses and shows the classes of the clicked one', async () => {
		await page.init();
		await search(" analisis ");

		expect(services.apiConnector.searchCourses).toHaveBeenCalledWith("analisis");
		let rows = tableRows(0);
		expect(rows.map(row => row.textContent)).toEqual([
			"NombreCodigo",
			"Analisis Economico854033",
			"Analisis Estructural I131022",
			"Analisis Estructural I261024",
			"Analisis Estructural I950226",
		]);

		rows[4].querySelector("a").click();
		await lastRunAsync;
		expect(services.apiConnector.getClassesForCourse).toHaveBeenCalledWith("950226", 0, 15);
		expect(tableRows(1).length).toBe(7);
	});

	it('loads more results by pages', async () => {
		let classes = fixture("course-class-schedules.json");
		let fullPage = [...classes, ...classes, ...classes]; // 15 classes
		services.apiConnector.getClassesForCourse.mockResolvedValueOnce(fullPage).mockResolvedValueOnce(classes);
		window.history.replaceState(null, "", "/autogestion/grado/?customPage=Buscar%20cursos&courseCode=950226");
		await page.init();

		let rows = tableRows(1);
		expect(rows.length).toBe(17);
		let moreResults = rows[16];
		expect(moreResults.style.display).toBe("");

		moreResults.querySelector("a").click();
		await lastRunAsync;
		expect(services.apiConnector.getClassesForCourse).toHaveBeenLastCalledWith("950226", 15, 15);
		rows = tableRows(1);
		expect(rows.length).toBe(22);
		expect(rows[21]).toBe(moreResults);
		expect(moreResults.style.display).toBe("none");
	});
});
