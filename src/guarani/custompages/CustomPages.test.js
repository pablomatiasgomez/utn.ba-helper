import {CustomPages} from './CustomPages.js';
import {CoursesSearchCustomPage} from './CoursesSearchCustomPage.js';
import {ProfessorsSearchCustomPage} from './ProfessorsSearchCustomPage.js';
import {PlanTrackingCustomPage} from './PlanTrackingCustomPage.js';

describe('CustomPages urls', () => {
	it('builds the url of a custom page', () => {
		expect(CustomPages.getCustomPageUrl(PlanTrackingCustomPage)).toBe("/autogestion/grado/?customPage=Seguimiento%20de%20Plan");
	});

	it('builds the url of a custom page with its param', () => {
		expect(CustomPages.getCourseResultsUrl("082041")).toBe("/autogestion/grado/?customPage=Buscar%20cursos&courseCode=082041");
		expect(CustomPages.getProfessorSurveyResultsUrl("PEREZ, JUAN & <B>"))
			.toBe("/autogestion/grado/?customPage=Buscar%20docentes&professorName=PEREZ%2C%20JUAN%20%26%20%3CB%3E");
	});

	it('omits an empty param', () => {
		expect(CustomPages.getCustomPageUrl(CoursesSearchCustomPage, "")).toBe("/autogestion/grado/?customPage=Buscar%20cursos");
	});
});

describe('CustomPages menu', () => {
	let customPages = new CustomPages(null, null, null, null);

	beforeEach(() => {
		document.body.innerHTML = `<div class="main-nav"><ul id="js-nav"></ul></div>`;
	});

	it('appends the menu once, with one item per custom page', () => {
		customPages.appendMenu();
		customPages.appendMenu();
		expect(document.querySelectorAll(".utnba-helper-menu").length).toBe(1);
		let links = Array.from(document.querySelectorAll(".utnba-helper-menu .dropdown-menu a"));
		expect(links.map(a => a.textContent)).toEqual(["Buscar cursos", "Buscar docentes", "Seguimiento de Plan"]);
		expect(links.map(a => a.getAttribute("href"))).toEqual([
			CustomPages.getCustomPageUrl(CoursesSearchCustomPage),
			CustomPages.getCustomPageUrl(ProfessorsSearchCustomPage),
			CustomPages.getCustomPageUrl(PlanTrackingCustomPage),
		]);
	});

	it('removes the menu', () => {
		customPages.appendMenu();
		customPages.removeMenu();
		expect(document.querySelector(".utnba-helper-menu")).toBeNull();
	});
});

describe('CustomPages.getSelectedPageHandler', () => {
	let customPages = new CustomPages(null, null, null, null);

	afterEach(() => {
		window.history.replaceState(null, "", "/");
	});

	it('returns null when no custom page is selected', () => {
		window.history.replaceState(null, "", "/autogestion/grado/calendario");
		expect(customPages.getSelectedPageHandler()).toBeNull();
	});

	it('returns null for an unknown custom page', () => {
		window.history.replaceState(null, "", "/autogestion/grado/?customPage=Unknown");
		expect(customPages.getSelectedPageHandler()).toBeNull();
	});

	it('returns a handler that renders the selected custom page', () => {
		window.history.replaceState(null, "", CustomPages.getCustomPageUrl(CoursesSearchCustomPage));
		document.body.innerHTML = `<div id="kernel_contenido"></div>`;

		let handler = customPages.getSelectedPageHandler();
		let page = handler();
		expect(page).toBeInstanceOf(CoursesSearchCustomPage);
		expect(document.querySelector("#kernel_contenido .main .titulo_operacion").textContent.trim()).toBe("Buscar cursos");
	});
});
