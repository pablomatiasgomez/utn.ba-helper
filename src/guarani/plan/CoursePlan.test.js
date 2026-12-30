import {CoursePlan} from './CoursePlan.js';
import {getNews, getStatuses} from './PlanNews.js';
import {getPriorities} from './PlanPriorities.js';
import {getHistoryAt, getHistoryBefore} from './PlanProjection.js';
import {getCourseMoment, getCurrentStep, getFinalExamMoment, getInProgressMoment, getMomentLabel} from './Moment.js';

const TODAY = new Date(2026, 8, 1);
const QUARTERLY = ["1C", "2C"];
const ANY = ["ANNUAL", ...QUARTERLY];

const signed = courseCode => ({kind: "REGISTER", requirement: "SIGNED", courseCode});
const passed = courseCode => ({kind: "REGISTER", requirement: "PASSED", courseCode});
const course = (courseCode, courseName, level, dependencies = [], elective = false) => ({courseCode, courseName, level, dependencies, elective});

// A tiny version of the plan, with made up codes.
const PLAN_COURSES = [
	course("1", "Algoritmos y Estructuras de Datos", 1),
	course("2", "Análisis Matemático I", 1),
	course("3", "Física I", 1, [{kind: "TAKE_FINAL_EXAM", requirement: "PASSED", courseCode: "1"}]),
	course("4", "Paradigmas de Programación", 2, [signed("1")]),
	course("5", "Diseño de Sistemas de Información", 3, [signed("4"), passed("1")]),
	course("6", "Legislación", 4),
	course("7", "Criptografía", 4, [signed("4"), passed("1")], true),
	course("8", "Bioinformática", 3, [signed("4")], true),
	course("9", "Neurociencia Aplicada", 5, [], true),
];

const taken = (courseCode, date) => ({courseCode, date, isPassed: true, isInProgress: false, isAbsent: false, isExpired: false});
const inProgress = (courseCode, date) => ({courseCode, date, isPassed: false, isInProgress: true, isAbsent: false, isExpired: false});
const HISTORY = {
	courses: [taken("1", new Date(2025, 11, 5)), taken("3", new Date(2024, 11, 5)), inProgress("4", new Date(2026, 7, 18)), inProgress("2", new Date(2026, 2, 25))],
	finalExams: [taken("1", new Date(2026, 1, 20))],
};

const createPlan = (saved, history = HISTORY, planCode = "K23") => new CoursePlan({planCode, planCourses: PLAN_COURSES, coursesHistory: history, today: TODAY}, saved);

describe('Moment', () => {
	it('writes february with the calendar year', () => {
		expect(getMomentLabel({year: 2026, period: "FEB"})).toBe("Feb 2027");
		expect(getMomentLabel({year: 2026, period: "ANNUAL"})).toBe("Anual 2026");
		expect(getMomentLabel({year: 2026, period: "1C", isVague: true})).toBe("2026");
	});

	it('guesses when a course was taken', () => {
		expect(getCourseMoment(new Date(2025, 6, 10), QUARTERLY)).toEqual({year: 2025, period: "1C"});
		expect(getCourseMoment(new Date(2025, 11, 10), QUARTERLY)).toEqual({year: 2025, period: "2C"});
		expect(getCourseMoment(new Date(2026, 1, 10), ["ANNUAL"])).toEqual({year: 2025, period: "ANNUAL"});
		expect(getCourseMoment(new Date(2025, 11, 10), ANY)).toEqual({year: 2025, period: "2C", isVague: true});
	});

	it('guesses when a final exam was taken', () => {
		expect(getFinalExamMoment(new Date(2026, 1, 20))).toEqual({year: 2025, period: "FEB"});
		expect(getFinalExamMoment(new Date(2026, 6, 20))).toEqual({year: 2026, period: "1C"});
		expect(getFinalExamMoment(new Date(2026, 11, 10))).toEqual({year: 2026, period: "2C"});
	});

	it('guesses the period of a course in progress', () => {
		expect(getInProgressMoment(new Date(2026, 2, 25), ANY, new Date(2026, 4, 1)).period).toBe("1C");
		expect(getInProgressMoment(new Date(2026, 2, 25), ANY, new Date(2026, 9, 1)).period).toBe("ANNUAL");
		expect(getInProgressMoment(new Date(2026, 7, 18), ANY, new Date(2026, 9, 1)).period).toBe("2C");
	});

	it('knows where we are', () => {
		expect(getCurrentStep(new Date(2026, 4, 1))).toBe(2026 * 3);
		expect(getCurrentStep(new Date(2026, 8, 1))).toBe(2026 * 3 + 1);
		expect(getCurrentStep(new Date(2027, 1, 1))).toBe(2026 * 3 + 2);
	});
});

describe('CoursePlan', () => {
	it('reads what was already done', () => {
		let plan = createPlan();
		expect(plan.getTaken("1")).toEqual({year: 2025, period: "ANNUAL"});
		expect(plan.getPassed("1")).toEqual({year: 2025, period: "FEB"});
		expect(plan.canPlan("1")).toBe(false);
		expect(plan.owesFinalExam("3")).toBe(true);
		expect(plan.isInProgress("4")).toBe(true);
		expect(plan.getPlanned("4")).toEqual({year: 2026, period: "2C"});
		expect(plan.canUnplan("4")).toBe(false);
	});

	it('takes the exam as the date when there is no course entry', () => {
		let plan = createPlan({}, {courses: [], finalExams: [taken("6", new Date(2025, 6, 1))]});
		expect(plan.getTaken("6")).toEqual({year: 2025, period: "1C"});
		expect(plan.getPassed("6")).toEqual({year: 2025, period: "1C"});
	});

	it('only offers the periods in which the course is given', () => {
		let plan = createPlan();
		let getPeriods = (courseCode, year) => plan.getOptions(courseCode, year).map(({period}) => period);
		expect(getPeriods("5", 2027)).toEqual(["ANNUAL"]);
		expect(getPeriods("6", 2027)).toEqual(["1C", "2C"]);
		expect(getPeriods("6", 2026)).toEqual(["2C"]); // The 1C is over
		expect(getPeriods("3", 2027)).toEqual(["1C", "2C", "FEB"]); // Final exam
		expect(getPeriods("2", 2027)).toEqual(["ANNUAL", "1C", "2C", "FEB"]); // In progress, and it is in the summer school
		expect(getPeriods("2", 2028)).toEqual(["ANNUAL", "1C", "2C"]);
		expect(createPlan({}, HISTORY, "X99").getOptions("6", 2027)).toHaveLength(3); // No data for that plan
	});

	it('finds conflicts and says why', () => {
		let plan = createPlan().withMoment("5", {year: 2026, period: "ANNUAL"});
		expect(plan.getConflict("5")).toMatchObject({reason: "MISSING_DEPENDENCIES", dependencies: [{requirement: "SIGNED", courseCode: "4"}]});
		expect(plan.getConflicts()).toEqual(["5"]);
		expect(plan.withMoment("5", {year: 2027, period: "ANNUAL"}).getConflicts()).toEqual([]);

		// Moving what it needs breaks it, but it stays where it was.
		let broken = plan.withMoment("5", {year: 2027, period: "ANNUAL"}).withMoment("4", {year: 2027, period: "1C"});
		expect(broken.getConflicts()).toEqual(["5"]);
		expect(broken.getPlanned("5")).toEqual({year: 2027, period: "ANNUAL"});
	});

	it('marks what is already in the past', () => {
		expect(createPlan({planned: {"6": {year: 2025, period: "1C"}}}).getConflict("6")).toEqual({reason: "LATE"});
	});

	it('only asks for requirements of a final exam one year after the course', () => {
		let history = {...HISTORY, finalExams: []};
		let plan = createPlan({}, history);
		expect(plan.withMoment("3", {year: 2025, period: "FEB"}).getMissing("3", {year: 2025, period: "FEB"})).toEqual([]);
		expect(plan.withMoment("3", {year: 2027, period: "1C"}).getConflict("3")).toMatchObject({dependencies: [{requirement: "PASSED", courseCode: "1"}]});
	});

	it('forgets the date of a course once it is signed', () => {
		let saved = createPlan().withMoment("4", {year: 2027, period: "1C"}).saved;
		let plan = createPlan(saved, {...HISTORY, courses: [...HISTORY.courses, taken("4", new Date(2026, 11, 5))]});
		expect(plan.owesFinalExam("4")).toBe(true);
		expect(plan.getPlanned("4")).toBeNull();
		expect(plan.withMoment("4", {year: 2026, period: "FEB"}).saved.planned["4"]).toEqual({year: 2026, period: "FEB", isFinalExam: true});
	});

	it('has places for electives', () => {
		let plan = createPlan();
		expect(plan.getMainCourses().filter(({elective}) => elective).map(({courseCode}) => courseCode)).toEqual(["E3.1", "E4.1", "E4.2", "E5.1", "E5.2", "E5.3", "E5.4"]);
		// Only what all the options ask for.
		expect(plan.getCourses().find(({courseCode}) => courseCode === "E3.1").dependencies).toEqual([signed("4"), {kind: "TAKE_FINAL_EXAM", requirement: "SIGNED", courseCode: "E3.1"}]);
		expect(plan.canPlan("7")).toBe(false); // It has to go in a place first

		plan = plan.withMoment("E3.1", {year: 2027, period: "1C"}).withElective("E3.1", "7");
		expect(plan.getPlanned("7")).toEqual({year: 2027, period: "1C"});
		expect(plan.getSlot("7").id).toBe("E3.1");
		expect(plan.getSlotOptions("E4.1").flatMap(({courses}) => courses).filter(({isTaken}) => isTaken).map(({courseCode}) => courseCode)).toEqual(["7"]);
		expect(plan.withElective("E3.1", null).getPlanned("E3.1")).toEqual({year: 2027, period: "1C"});
	});

	it('puts the electives that were already taken in a place', () => {
		let plan = createPlan({slots: {"E3.1": "7"}}, {...HISTORY, courses: [...HISTORY.courses, taken("8", new Date(2025, 6, 5))]});
		expect(plan.getSlot("8").id).toBe("E4.1");
	});

	it('imagines the history at the end of a year', () => {
		let plan = createPlan().withMoment("5", {year: 2027, period: "ANNUAL"});
		let getCodes = entries => entries.map(({courseCode}) => courseCode).sort();
		expect(getCodes(getHistoryAt(plan, 2025).courses)).toEqual(["1", "3"]);
		expect(getCodes(getHistoryAt(plan, 2026).courses)).toEqual(["1", "2", "3", "4"]);
		expect(getCodes(getHistoryAt(plan, 2027).finalExams)).toEqual(["1", "2", "4", "5"]);
		expect(plan.getYears()).toEqual([2024, 2025, 2026, 2027]);
	});

	it('tells what could be taken in a year, if the rest goes as planned', () => {
		// Course 4 is in progress, so by 2027 it counts as done.
		let plan = createPlan({planned: {6: {year: 2028, period: "1C"}}});
		expect(plan.getChoiceIn("4", 2027)).toBeNull();
		expect(plan.getChoiceIn("5", 2027).missing).toEqual([]);
		expect(plan.getChoiceIn("6", 2027).missing).toEqual([]);
		expect(plan.isPlannedIn("6", 2028)).toBe(true);
		expect(plan.getChoiceIn("6", 2029)).toBeNull();
		expect(getHistoryBefore(plan, 2027).courses.map(course => course.courseCode)).toContain("4");
	});

	it('finds the courses that delay the end', () => {
		expect(getPriorities(createPlan()).pendingCount).toBeGreaterThan(0);

		let planCourses = PLAN_COURSES.filter(({elective}) => !elective);
		let plan = new CoursePlan({planCode: "K23", planCourses, coursesHistory: HISTORY, today: TODAY});
		plan = plan.withMoment("5", {year: 2027, period: "ANNUAL"}).withMoment("6", {year: 2027, period: "1C"}).withMoment("3", {year: 2026, period: "FEB"});
		// Failing 4 pushes 5 to the next year. Failing 6 is fine, because there is still the 2C.
		expect(getPriorities(plan)).toEqual({pendingCount: 0, endYear: 2027, delays: new Map([["4", 2028], ["5", 2028]])});
	});

	it('only counts the seminar for the título intermedio, and it goes last', () => {
		let business = course("100", "Sistemas y Procesos de Negocio", 1);
		let planCourses = [...PLAN_COURSES, business, course("101", "Lógica y Estructuras Discretas", 1)];
		// The code of the plan can be any other, it is found by its courses.
		let plan = new CoursePlan({planCode: "X99", planCourses, coursesHistory: HISTORY, today: TODAY});
		expect(plan.isOptional("SEM")).toBe(true);
		let {pendingCount} = getPriorities(plan);
		plan = plan.withMoment("SEM", {year: 2027, period: "1C"});
		expect(getPriorities(plan).pendingCount).toBe(pendingCount);
		expect(plan.getConflict("SEM")).toMatchObject({reason: "MISSING_FOR_DEGREE", courses: expect.arrayContaining([expect.objectContaining({courseCode: "100"})])});
	});

	it('tells what is left for february once the classes are over', () => {
		expect(createPlan().getFebruaryOptions()).toEqual({finalExams: [], courses: []});
		let plan = new CoursePlan({planCode: "K23", planCourses: PLAN_COURSES, coursesHistory: HISTORY, today: new Date(2026, 11, 25)});
		expect(plan.getFebruaryOptions()).toEqual({finalExams: ["3"], courses: ["2"]});
	});

	it('tells what changed since the last time', () => {
		let plan = createPlan();
		let newPlan = plan.withHistory({courses: [...HISTORY.courses.slice(0, 2), taken("4", new Date(2026, 11, 5))], finalExams: [...HISTORY.finalExams, taken("3", new Date(2026, 11, 10))]});
		expect(getNews(plan, getStatuses(plan))).toEqual([]);
		expect(getNews(newPlan, getStatuses(plan)).sort((a, b) => a.courseCode - b.courseCode)).toEqual([
			{courseCode: "2", status: null},
			{courseCode: "3", status: "PASSED"},
			{courseCode: "4", status: "SIGNED"},
		]);
	});
});
