import {jest} from '@jest/globals';
import {PlanTrackingCustomPage} from './PlanTrackingCustomPage.js';

import fs from "node:fs";
import path from "node:path";

const __dirname = import.meta.dirname;
const fixture = name => JSON.parse(fs.readFileSync(path.resolve(__dirname, './__fixtures__/', name), 'utf8'));

// "Today" is in ciclo lectivo 2025, which is the "último ciclo" for the CL2027 peso académico.
const NOW = new Date(2025, 11, 1);

/**
 * Made up history (as parsed by PagesDataParser.getCoursesHistory) for the courses in plan-courses.json,
 * covering every course status and every term of both peso académico formulas.
 */
const COURSES_HISTORY = {
	courses: [
		{courseCode: "950220", date: new Date(2023, 6, 1), isPassed: true}, // Ingeniería Civil I, final passed
		{courseCode: "950605", date: new Date(2023, 6, 1), isPassed: true}, // Física I, final passed
		{courseCode: "950701", date: new Date(2023, 11, 1), isPassed: true}, // Álgebra, final failed and then passed
		{courseCode: "950702", date: new Date(2025, 6, 1), isPassed: true}, // Análisis Matemático I, signed in the último ciclo, absent to the final
		{courseCode: "951407", date: new Date(2022, 6, 1), isPassed: true, isExpired: true}, // Química General, expired
		{courseCode: "950299", date: new Date(2025, 3, 10), isInProgress: true}, // Fundamentos de Informática
		{courseCode: "951601", date: new Date(2025, 3, 10), isAbsent: true}, // Sistemas de Representación, abandoned in the último ciclo
		{courseCode: "950703", date: new Date(2024, 11, 1), isPassed: true}, // Análisis Matemático II, signed, but missing 950702 passed to take the final
	],
	finalExams: [
		{courseCode: "950220", date: new Date(2023, 11, 10), isPassed: true, grade: 8, weightedGrade: 8},
		{courseCode: "950605", date: new Date(2024, 1, 20), isPassed: true, grade: 6, weightedGrade: 6},
		{courseCode: "950701", date: new Date(2024, 1, 20), isPassed: false, grade: 2, weightedGrade: 2},
		{courseCode: "950701", date: new Date(2024, 6, 15), isPassed: true, grade: 7, weightedGrade: 7},
		{courseCode: "950702", date: new Date(2025, 6, 20), isPassed: false, isAbsent: true, grade: null, weightedGrade: null},
		{courseCode: "951604", date: new Date(2025, 7, 1), isPassed: true, grade: null, weightedGrade: null}, // Equivalencia, without grade
	],
};

describe('PlanTrackingCustomPage', () => {
	let container;
	let services;

	beforeEach(async () => {
		jest.useFakeTimers({now: NOW});
		document.body.innerHTML = `<div class="utnba-helper"><div class="main"></div></div>`;
		container = document.querySelector(".main");
		services = {
			pagesDataParser: {
				getStudentPlanCode: jest.fn(async () => "O95A"),
				getCoursesHistory: jest.fn(async () => COURSES_HISTORY),
			},
			apiConnector: {
				getPlanCourses: jest.fn(async () => fixture("plan-courses.json")),
			},
			dataCollector: {
				logUserStat: jest.fn(async () => undefined),
			},
		};
		await new PlanTrackingCustomPage(container, services).init();
	});

	afterEach(() => {
		jest.useRealTimers();
	});

	const courseStatus = courseCode => {
		return container.querySelector(`.course[data-course-code="${courseCode}"] .status`).textContent.trim();
	};

	it('renders the page', () => {
		expect(services.apiConnector.getPlanCourses).toHaveBeenCalledWith("O95A");
		expect(container.querySelector("h3").textContent).toBe("Plan O95A");
		expect(container.innerHTML).toMatchSnapshot();
	});

	it('logs the user stats', () => {
		// pesoAcademico, pesoAcademicoCL2027, passedWeightedGradesAverage, allWeightedGradesAverage, passed count, failed count
		expect(services.dataCollector.logUserStat).toHaveBeenCalledWith(18, -8, 7, 5.75, 4, 2);
	});

	it('shows the grades summary', () => {
		let rows = Array.from(container.querySelectorAll(".grades-summary-notes")[0].previousElementSibling.querySelectorAll("tr"))
			.map(tr => Array.from(tr.children).map(td => td.textContent));
		expect(rows).toEqual([
			["Peso académico (hasta CL2026)", "18 (11*4 - 5*4 - 3*2) a"],
			["Peso académico (desde CL2027)", "-8 (11*4 - 7*3 - 19*1 - 17*1 + 5*1) b"],
			["Cantidad de materias aprobadas", "4"],
			["Cantidad de finales desaprobados", "2"],
			["Promedio de notas ponderadasc con desaprobados", "5.75"],
			["Promedio de notas ponderadasc sin desaprobados", "7"],
			["Promedio de notas originalesc con desaprobados", "5.75"],
			["Promedio de notas originalesc sin desaprobados", "7"],
		]);
		expect(container.querySelector(".grades-summary-notes").textContent).toContain(`considerando ciclo lectivo 2025 como "último ciclo"`);
	});

	it('shows the status of each course', () => {
		let levels = Array.from(container.querySelectorAll(".plan-tracking th")).map(th => th.textContent);
		expect(levels).toEqual(["Nivel 1", "Nivel 2", "Nivel 5"]);

		expect(courseStatus("950220")).toBe("Aprobada");
		expect(courseStatus("951604")).toBe("Aprobada"); // Equivalencia
		expect(courseStatus("950299")).toBe("Cursando");
		expect(courseStatus("950702")).toBe("Puede rendir final");
		expect(courseStatus("951407")).toBe("Puede rendir final (vencida)");
		expect(courseStatus("951601")).toBe("Puede cursar"); // Abandoned, no requirements to register
		expect(courseStatus("950703")).toBe("Firmada"); // Missing 950702 passed to take the final
		expect(courseStatus("950704")).toBe("Puede cursar"); // Requires 950701 and 950702 signed
		expect(courseStatus("950231")).toBe("Bloqueada"); // Missing requirements
	});

	it('sorts each level by status', () => {
		let level1 = Array.from(container.querySelectorAll(".plan-tracking td")[0].querySelectorAll(".course")).map(div => div.dataset.courseCode);
		expect(level1).toEqual(["950220", "950605", "950701", "951604", "950299", "950702", "951407", "951601"]);
	});

	const getCourse = courseCode => container.querySelector(`.course[data-course-code="${courseCode}"]`);
	const getCode = (courseCode, dependencyCode) => getCourse(courseCode).querySelector(`[data-dependency-code="${dependencyCode}"]`);

	it('shows the required courses, and strikes through the ones that are met', () => {
		let dependencies = getCourse("950703").querySelector(".uh-dependency-list");
		expect(Array.from(dependencies.children).map(row => row.textContent)).toEqual([
			"Aprobadas para el final: AGA AM1",
		]);
		let met = Array.from(dependencies.querySelectorAll(".met")).map(code => code.getAttribute("aria-label"));
		expect(met).toEqual([
			"AGA, Álgebra y Geometría Analítica, cumplida",
		]);
		expect(dependencies.querySelector(".uh-dependency-code:not(.met)").getAttribute("aria-label")).toBe("AM1, Análisis Matemático I, pendiente");
		expect(getCourse("950220").querySelector(".uh-dependency-list")).toBeNull();
		expect(getCourse("950703").querySelector(".label").textContent).toBe("[AM2]");

		// Before taking it, what matters is what you need to take it. The rest is one hover away.
		let toRegister = getCourse("950704").querySelector(".uh-dependency-list");
		expect(toRegister.textContent).toBe("Regularizadas: AGA AM1");
		expect(toRegister.title).toContain("Para rendir el final: ");
	});

	it('highlights the required course while its code is hovered', () => {
				getCode("950703", "950701").dispatchEvent(new MouseEvent("mouseover", {bubbles: true}));
		expect(container.classList.contains("highlighting-dependency")).toBe(true);
		expect(Array.from(container.querySelectorAll(".dependency-target"))).toEqual([getCourse("950701")]);
		expect(Array.from(container.querySelectorAll(".dependency-source"))).toEqual([getCourse("950703")]);

		getCourse("950220").dispatchEvent(new MouseEvent("mouseover", {bubbles: true}));
		expect(container.classList.contains("highlighting-dependency")).toBe(false);
		expect(container.querySelector(".dependency-target, .dependency-source")).toBeNull();
	});

	it('moves between the codes of a course with the arrow keys', () => {
		let [first, second] = getCourse("950703").querySelectorAll(".uh-dependency-code");
		first.focus();
		expect([first.tabIndex, second.tabIndex]).toEqual([0, -1]);
		expect(getCourse("950701").classList.contains("dependency-target")).toBe(true);
		first.dispatchEvent(new KeyboardEvent("keydown", {key: "ArrowRight", bubbles: true, cancelable: true}));
		expect(document.activeElement).toBe(second);
		expect([first.tabIndex, second.tabIndex]).toEqual([-1, 0]);
		expect(getCourse("950702").classList.contains("dependency-target")).toBe(true);
		second.dispatchEvent(new KeyboardEvent("keydown", {key: "Escape", bubbles: true, cancelable: true}));
		expect(container.querySelector(".dependency-target")).toBeNull();
	});

	it('scrolls to the required course when clicking its code', () => {
		let scrollIntoView = jest.fn();
		getCourse("950701").scrollIntoView = scrollIntoView;
		getCode("950703", "950701").click();
		expect(scrollIntoView).toHaveBeenCalledTimes(1);
		expect(getCourse("950701").classList.contains("dependency-target")).toBe(true);
	});

	it('hides the electives that are not started until clicking "Mostrar todas"', () => {
		let electives = () => Array.from(container.querySelectorAll(".course.level-5")).filter(div => div.textContent.includes("Elasticidad") || div.textContent.includes("Prefabricación"));
		expect(electives().every(div => div.classList.contains("hidden"))).toBe(true);

		let showElectives = container.querySelector(".show-electives");
		showElectives.click();

		expect(electives().some(div => div.classList.contains("hidden"))).toBe(false);
		expect(container.querySelector(".show-electives")).toBeNull();
	});
});
