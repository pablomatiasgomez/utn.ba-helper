import {DegreeRequirements} from './DegreeRequirements.js';
import {normalizeCourseName} from '../../plan/CourseNames.js';
import {checkDegreeRequirement} from '../../plan/DegreeProgress.js';
import {DEGREE_REQUIREMENTS} from '../../plan/DegreeRequirementsData.js';

const getRequirement = id => DEGREE_REQUIREMENTS["K23"].find(requirement => requirement.id === id);

// Made up codes. Names are written as Guarani could show them.
const PLAN_COURSES = [
	{courseCode: "100001", courseName: "Lógica y Estructuras Discretas", level: 1},
	{courseCode: "100002", courseName: "ALGORITMOS Y ESTRUCTURAS DE DATOS (Integradora)", level: 1},
	{courseCode: "100003", courseName: "Física I", level: 1},
	{courseCode: "200001", courseName: "Sintaxis y Semantica de los Lenguajes", level: 2},
	{courseCode: "200002", courseName: "Paradigmas de Programación", level: 2},
	{courseCode: "300001", courseName: "Desarrollo de Software", level: 3},
	{courseCode: "300002", courseName: "Bases de Datos", level: 3},
	{courseCode: "300003", courseName: "Criptografía", level: 3, elective: true},
	{courseCode: "300004", courseName: "Patrones Algorítmicos", level: 3, elective: true},
];
const INITIAL_DEVELOPER_CODES = ["100001", "100002", "200001", "200002"];

describe('DegreeRequirements', () => {
	it('normalizes the course names', () => {
		expect(normalizeCourseName("Diseño de Sistemas de Información (Integradora)")).toBe("diseno de sistemas de informacion");
		expect(normalizeCourseName("  ANÁLISIS  MATEMÁTICO II ")).toBe("analisis matematico ii");
	});

	it('does not repeat courses in any requirement', () => {
		Object.values(DEGREE_REQUIREMENTS).flat().forEach(({courses}) => {
			expect(new Set(courses.map(normalizeCourseName)).size).toBe(courses.length);
		});
	});

	describe('checkDegreeRequirement', () => {
		it('returns the missing courses', () => {
			expect(checkDegreeRequirement(getRequirement("initial-developer"), PLAN_COURSES, ["100001", "100002", "100003"])).toEqual({
				courseCodes: INITIAL_DEVELOPER_CODES,
				missingCourses: [PLAN_COURSES[3], PLAN_COURSES[4]],
				isElectiveMissing: false,
				chosenElective: null,
				totalCount: 4,
				passedCount: 2,
				isCompleted: false,
			});
		});

		it('needs an elective of one of the areas', () => {
			let passed = [...INITIAL_DEVELOPER_CODES, "300001", "300002", "300003"];
			let result = checkDegreeRequirement(getRequirement("advanced-developer"), PLAN_COURSES, passed);
			expect([result.isElectiveMissing, result.passedCount, result.isCompleted]).toEqual([true, 6, false]);
			expect(result.courseCodes).toContain("300004"); // The one that would be useful
			expect(result.courseCodes).not.toContain("300003");

			result = checkDegreeRequirement(getRequirement("advanced-developer"), PLAN_COURSES, [...passed, "300004"]);
			expect([result.isElectiveMissing, result.passedCount, result.isCompleted]).toEqual([false, 7, true]);
		});

		it('accepts any elective of the level', () => {
			let result = checkDegreeRequirement(getRequirement("intermediate-degree"), PLAN_COURSES, ["300003"]);
			expect([result.isElectiveMissing, result.passedCount, result.totalCount]).toEqual([false, 1, 25]);
		});

		it('is never completed when a course is not found in the plan', () => {
			let result = checkDegreeRequirement(getRequirement("initial-developer"), PLAN_COURSES.slice(1), INITIAL_DEVELOPER_CODES);
			expect(result.isCompleted).toBe(false);
			expect(result.missingCourses).toEqual([{courseName: "Lógica y Estructuras Discretas"}]);
		});
	});

	describe('menu', () => {
		let planDiv;
		let select = id => {
			let select = document.querySelector(".uh-degree-requirements select");
			select.value = id;
			select.dispatchEvent(new Event("change"));
		};
		let highlighted = () => Array.from(planDiv.querySelectorAll(".course:not(.not-required)")).map(element => element.dataset.courseCode);
		let description = () => document.querySelector(".uh-degree-requirements-summary");

		beforeEach(() => {
			document.body.innerHTML = `<div id="toolbar"></div><div id="plan">${PLAN_COURSES.map(course => `<div class="course" data-course-code="${course.courseCode}"></div>`).join("")}</div>`;
			planDiv = document.querySelector("#plan");
		});

		it('is not shown for plans without data', () => {
			new DegreeRequirements(document.querySelector("#toolbar"), planDiv, "K08").update(PLAN_COURSES, []);
			new DegreeRequirements(document.querySelector("#toolbar"), planDiv, null).update([], []);
			expect(document.querySelector(".uh-degree-requirements")).toBeNull();
		});

		it('highlights the required courses and shows what is missing', () => {
			new DegreeRequirements(document.querySelector("#toolbar"), planDiv, "K23").update(PLAN_COURSES, ["100001"]);
			expect(highlighted().length).toBe(PLAN_COURSES.length);
			expect(description().innerHTML).toBe("");

			select("initial-developer");
			expect(highlighted()).toEqual(INITIAL_DEVELOPER_CODES);
			expect(description().textContent).toContain("1 de 4 materias aprobadas");
			expect(description().textContent).toContain("Faltan: AYED, SySL, PdP.");
			expect(description().querySelector("a")).toBeNull();

			select("");
			expect(highlighted().length).toBe(PLAN_COURSES.length);
			expect(description().innerHTML).toBe("");
		});

		it('keeps the selection when the table is updated, and links to request the badge once completed', () => {
			let degreeRequirements = new DegreeRequirements(document.querySelector("#toolbar"), planDiv, "K23");
			degreeRequirements.update(PLAN_COURSES, []);
			select("initial-developer");
			degreeRequirements.update(PLAN_COURSES, INITIAL_DEVELOPER_CODES);
			expect(description().textContent).toContain("4 de 4 materias aprobadas");
			expect(description().querySelector("a").textContent).toBe("Solicitar insignia");

			// The badge is for today, not for how a year is going to end.
			degreeRequirements.update(PLAN_COURSES, INITIAL_DEVELOPER_CODES, 2028);
			expect(description().textContent).toContain("4 de 4 materias aprobadas al terminar 2028.");
			expect(description().querySelector("a")).toBeNull();
		});

		it('finds the plan by its courses, and lights up a missing one', () => {
			let planCourses = [...PLAN_COURSES, {courseCode: "100009", courseName: "Sistemas y Procesos de Negocio", level: 1}];
			new DegreeRequirements(document.querySelector("#toolbar"), planDiv, "X99").update(planCourses, []);
			select("initial-developer");
			description().querySelector("[data-dependency-code='200001']").dispatchEvent(new MouseEvent("mouseover", {bubbles: true}));
			expect(planDiv.querySelector(".dependency-target").dataset.courseCode).toBe("200001");
		});

		it('says when the elective you chose is useful', () => {
			let planCourses = [...PLAN_COURSES.slice(0, -1), {...PLAN_COURSES.at(-1), isChosen: true}];
			new DegreeRequirements(document.querySelector("#toolbar"), planDiv, "K23").update(planCourses, []);
			select("advanced-developer");
			expect(description().textContent).toContain("(Patrones Algorítmicos cuenta).");
		});

		it('shows the courses that are only for that degree', () => {
			planDiv.insertAdjacentHTML("beforeend", `<div class="course hidden" data-course-code="SEM" data-only-required></div>`);
			new DegreeRequirements(document.querySelector("#toolbar"), planDiv, "K23").update([...PLAN_COURSES, {courseCode: "SEM", courseName: "Seminario Integrador", level: 3}], []);
			let seminar = planDiv.querySelector("[data-course-code=SEM]");
			select("intermediate-degree");
			expect(seminar.classList.contains("hidden")).toBe(false);
			select("");
			expect(seminar.classList.contains("hidden")).toBe(true);
		});
	});
});
