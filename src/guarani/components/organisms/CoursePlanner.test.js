import {jest} from '@jest/globals';
import {PlanTrackingCustomPage} from '../../custompages/PlanTrackingCustomPage.js';
import {readSchedule} from '../../plan/PlanSchedule.js';

const course = (courseCode, courseName, level, requirements = [], elective = false) => ({
	courseCode, courseName, level, elective,
	dependencies: requirements.map(courseCode => ({kind: "REGISTER", requirement: "SIGNED", courseCode})),
});
const PLAN_COURSES = [
	course("1", "Algoritmos y Estructuras de Datos", 1),
	course("2", "Física I", 1),
	course("4", "Paradigmas de Programación", 2, ["1"]),
	course("5", "Diseño de Sistemas de Información", 3, ["4"]),
	course("7", "Criptografía", 4, [], true),
	course("9", "Neurociencia Aplicada", 5, [], true),
];
const taken = (courseCode, date) => ({courseCode, date, isPassed: true, isInProgress: false, isAbsent: false, isExpired: false, grade: 8, weightedGrade: 8});
const getHistory = () => ({
	courses: [taken("1", new Date(2025, 11, 5)), taken("2", new Date(2024, 11, 5))],
	finalExams: [taken("1", new Date(2025, 11, 5))],
});

// Goes through the real page, so it also checks that the planner fits in the table.
describe('CoursePlanner', () => {
	let container;
	let services;

	beforeEach(async () => {
		jest.useFakeTimers({now: new Date(2026, 8, 1), doNotFake: ["queueMicrotask", "nextTick"]});
		HTMLDialogElement.prototype.showModal = function() {
			this.open = true;
		};
		HTMLDialogElement.prototype.close = function() {
			this.open = false;
			this.dispatchEvent(new Event("close"));
		};
		Element.prototype.scrollIntoView = () => {
		};
		services = {
			pagesDataParser: {getStudentPlanCode: async () => "K23", getCoursesHistory: jest.fn(async () => getHistory())},
			apiConnector: {getPlanCourses: async () => PLAN_COURSES},
			dataCollector: {logUserStat: async () => undefined, getHashedStudentId: () => 123},
			utils: {runAsync: (name, fn) => fn()},
		};
		await openPage();
	});

	afterEach(() => jest.useRealTimers());

	const openPage = async () => {
		document.body.innerHTML = `<div class="utnba-helper"><div class="main"></div></div>`;
		container = document.querySelector(".main");
		await new PlanTrackingCustomPage(container, services).init();
	};
	const $ = selector => container.querySelector(selector);
	const getCard = courseCode => $(`.course[data-course-code="${courseCode}"]:not(.uh-final-exam)`);
	const getTag = courseCode => getCard(courseCode).querySelector(".uh-period");
	const pressKey = (key, options) => document.activeElement.dispatchEvent(new KeyboardEvent("keydown", {key, bubbles: true, cancelable: true, ...options}));
	const chooseYear = year => {
		let select = $(".uh-popover select");
		select.value = String(year);
		select.dispatchEvent(new Event("change", {bubbles: true}));
	};
	const plan = (courseCode, year, period) => {
		getCard(courseCode).querySelector("[data-action=plan]").click();
		chooseYear(year);
		if (period) $(`.uh-popover [data-moment$=",${period}"]`).click();
		$(".uh-popover")?.close();
	};

	it('shows a period button only in what can be planned', () => {
		expect(getTag("1").tagName).toBe("SPAN");
		expect(getTag("1").textContent).toBe("Anual 2025");
		expect(getTag("2").textContent).toBe("+ final");
		expect(getTag("4").textContent).toBe("+");
	});

	it('plans a course, saves it and undoes it', async () => {
		plan("4", 2027, "1C");
		expect(getTag("4").textContent).toBe("1C 2027");
		expect(document.activeElement).toBe(getCard("4"));

		await openPage();
		expect(getTag("4").textContent).toBe("1C 2027");

		plan("4", 2028, "2C");
		pressKey("z", {ctrlKey: true});
		expect(getTag("4").textContent).toBe("1C 2027");

		getTag("4").click();
		$(".uh-popover [data-action=remove]").click();
		expect(getTag("4").textContent).toBe("+");
	});

	it('only asks for the year when the course is annual', () => {
		getTag("5").click();
		expect($(".uh-popover .periods")).toBeNull();
		chooseYear(2028);
		expect(getTag("5").textContent).toContain("Anual 2028");
	});

	it('shows the conflicts', () => {
		plan("5", 2027);
		expect(getCard("5").getAttribute("aria-label")).toContain("Antes te falta firmar Paradigmas de Programación.");
		expect($("[data-action=conflicts]").textContent).toContain("1 conflicto");
		plan("4", 2026, "2C");
		expect($("[data-action=conflicts]").hidden).toBe(true);
	});

	it('shows how the plan looks in other years', () => {
		plan("4", 2026, "2C");
		plan("5", 2027);
		$(".uh-year-stepper [data-arrow=next]").click();
		expect($(".uh-year-stepper .selected").textContent).toBe("2027");
		expect(getCard("4").textContent).toContain("Aprobada");
		expect(getCard("5").textContent).toContain("Planificada");
		expect(getCard("5").style.backgroundColor).toBe("rgb(255, 140, 66)");
		expect($(".summary").textContent).toContain("Ciclo 2027: 1 materia en naranja. Al terminar");
	});

	it('chooses an elective for a place', () => {
		getCard("E4.1").querySelector("[data-action=elective]").click();
		$(`.uh-popover [data-elective="7"]`).click();
		expect(getCard("E4.1")).toBeNull();
		expect(getCard("7").textContent).toContain("Criptografía");
	});

	it('arranges the plan by year, with the final exams apart', () => {
		plan("4", 2027, "1C");
		plan("2", 2027, "FEB");
		$("[data-segment][data-value=year]").click();
		let getColumn = year => Array.from($(`[data-calendar-year="${year}"]`).querySelectorAll(".course"), card => card.dataset.courseCode + (card.matches(".uh-final-exam") ? " final" : ""));
		expect(getColumn(2024)).toEqual(["2"]);
		expect(getColumn(2027)).toEqual(["2 final", "4"]);
		expect($(`[data-calendar-year="2028"]`).hidden).toBe(true);
		expect($(".uh-tray").textContent).toContain("Diseño de Sistemas de Información");
	});

	it('can show only what is left to pass', () => {
		let showPending = value => {
			let select = $(".uh-toolbar .view select");
			select.value = value;
			select.dispatchEvent(new Event("change", {bubbles: true}));
		};
		showPending("pending");
		expect(getCard("1")).toBeNull();
		expect(getTag("2").textContent).toBe("+ final"); // The final exam is still pending.
		expect(readSchedule().isPendingOnly).toBe(true);
		plan("4", 2027, "1C");
		$("[data-segment][data-value=year]").click();
		expect(getCard("1")).toBeNull();
		expect(getCard("2")).not.toBeNull();
		expect($(`[data-calendar-year="2027"]`).textContent).toContain("Paradigmas");
		$(".uh-year-stepper [data-arrow=next]").click();
		$(".uh-year-stepper [data-arrow=next]").click();
		expect(getCard("4")).not.toBeNull(); // Planned is not the same as passed.
		showPending("all");
		expect(getCard("1")).not.toBeNull();
	});

	it('leaves out the levels with nothing pending', async () => {
		let history = getHistory();
		history.finalExams.push(taken("2", new Date(2026, 6, 20)));
		services.pagesDataParser.getCoursesHistory.mockResolvedValue(history);
		await openPage();
		let select = $(".uh-toolbar .view select");
		select.value = "pending";
		select.dispatchEvent(new Event("change", {bubbles: true}));
		expect($("th").textContent).toBe("Nivel 2");
		expect(container.querySelectorAll(".uh-plan-table th")).toHaveLength(container.querySelectorAll(".uh-plan-table td").length);
	});

	it('paints what could be taken in the chosen year', () => {
		const BLUE = "rgb(85, 85, 187)";
		plan("4", 2027, "1C");
		$("[data-segment][data-value=year]").click();
		$(`[data-calendar-year="2027"] [data-year]`).click();
		expect(getCard("4").textContent).toContain("Planificada");
		expect(getCard("5").textContent).toContain("Bloqueada"); // It is annual, so it can not start after 4.
		$(".uh-year-stepper [data-arrow=next]").click();
		expect($(`[data-calendar-year="2028"]`).hidden).toBe(false);
		expect(getCard("4").textContent).toContain("Aprobada");
		expect(getCard("5").style.backgroundColor).toBe(BLUE);
		expect($(".summary").textContent).toContain("En 2028 podrías cursar");
		$(`[data-calendar-year="2028"] [data-year]`).click();
		expect($(".uh-year-stepper .selected").textContent).toBe("Hoy");
		expect($(`[data-calendar-year="2028"]`).hidden).toBe(true);
	});

	describe('dragging in december, when nothing else can be taken this year', () => {
		const drag = (type, element) => element.dispatchEvent(Object.assign(new MouseEvent(type, {bubbles: true, cancelable: true, clientX: 10, clientY: 10}), {dataTransfer: {setData: () => undefined}}));
		const isVisible = year => !$(`[data-calendar-year="${year}"]`).hidden;

		beforeEach(async () => {
			jest.setSystemTime(new Date(2026, 11, 25));
			document.elementFromPoint = () => null;
			Element.prototype.scrollBy = () => undefined;
			Element.prototype.scrollTo = () => undefined;
			await openPage();
			$("[data-segment][data-value=year]").click();
			drag("dragstart", getCard("4"));
			jest.runOnlyPendingTimers();
		});

		it('shows the first year that works even if there was nothing planned', () => {
			expect([isVisible(2027), isVisible(2028)]).toEqual([true, false]);
			drag("dragend", getCard("4"));
			expect(isVisible(2027)).toBe(false);
		});

		it('brings the board into view only when the course comes from the tray', () => {
			let scrolled = [];
			Element.prototype.scrollIntoView = function() {
				scrolled.push(this.className);
			};
			drag("dragend", getCard("4"));
			drag("dragstart", getCard("4"));
			jest.runOnlyPendingTimers();
			expect(scrolled).toEqual(["uh-year-board"]);
			drag("drop", $(`[data-calendar-year="2027"] [data-moment="2027,1C"]`));
			scrolled.length = 0;
			drag("dragstart", getCard("4"));
			jest.runOnlyPendingTimers();
			expect(scrolled).toEqual([]);
		});

		it('shows the empty year next to the one under the mouse', () => {
			drag("dragover", $(`[data-calendar-year="2027"]`));
			expect([isVisible(2028), isVisible(2029)]).toEqual([true, false]);
			drag("dragover", $(`[data-calendar-year="2028"]`));
			expect(isVisible(2029)).toBe(true);
			drag("drop", $(`[data-calendar-year="2028"] [data-moment="2028,1C"]`));
			expect(getTag("4").textContent).toBe("1C 2028");
			expect([isVisible(2027), isVisible(2028), isVisible(2029)]).toEqual([false, true, false]);
		});
	});

	it('moves with the arrows and is a single tab stop', () => {
		expect(container.querySelectorAll(".course[tabindex='0']")).toHaveLength(1);
		$(".course[tabindex='0']").focus();
		let first = document.activeElement;
		pressKey("ArrowDown");
		expect(document.activeElement).not.toBe(first);
		pressKey("ArrowRight");
		expect(document.activeElement).toBe(getCard("4"));
		expect(container.querySelectorAll(".course[tabindex='0']")).toHaveLength(1);
		pressKey("Enter");
		expect($(".uh-popover h4").textContent).toBe("Paradigmas de Programación");
	});

	it('syncs without touching what was planned', async () => {
		plan("5", 2028);
		let history = getHistory();
		history.finalExams.push(taken("2", new Date(2026, 6, 20)));
		services.pagesDataParser.getCoursesHistory.mockResolvedValue(history);
		$("[data-action=sync]").click();
		await new Promise(resolve => queueMicrotask(() => queueMicrotask(resolve)));
		expect($(".uh-sync-summary").textContent).toContain("Física I: aprobada");
		expect(getTag("5").textContent).toContain("Anual 2028");
	});
});
