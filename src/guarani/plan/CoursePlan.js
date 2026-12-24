import {getCicloLectivo} from '../CicloLectivo.js';
import {readHistory} from './CourseHistory.js';
import {isSameCourse} from './CourseNicknames.js';
import {CourseOfferings} from './CourseOfferings.js';
import {DEGREE_REQUIREMENTS} from './DegreeRequirementsData.js';
import {fillSlots, getSlotDependencies, getSlotOptions} from './ElectiveSlots.js';
import {FEBRUARY, FIRST, SECOND, fromCalendarYear, getCalendarYear, getCurrentStep, getEnd, getEndOfYear, getStart, isSameMoment} from './Moment.js';
import {findPlanId} from './PlanIds.js';
import {addSeminar, isSeminar} from './Seminar.js';

const NEVER = Infinity;

// Your plan: what you already did plus what you want to do, and when. All the rules live here and nothing about how it looks.
// It never changes. Each change gives back a new plan, so undoing is just going back to the old one.
export class CoursePlan {
	#source;
	#saved;
	#offerings;
	#intermediateDegree;
	#today;
	#courses;
	#slots;
	#taken;
	#inProgress;
	#triedThisYear;

	// The source is {planCode, planCourses, coursesHistory, today}. Saved is what we keep between visits: {planned, slots}.
	constructor(source, saved) {
		this.#source = source;
		this.#saved = {planned: {}, slots: {}, ...saved};
		let planId = findPlanId(source.planCode, source.planCourses);
		this.#intermediateDegree = DEGREE_REQUIREMENTS[planId]?.find(({id}) => id === "intermediate-degree");
		this.#offerings = new CourseOfferings(planId);
		this.#today = source.today;
		let planCourses = source.planCourses.filter(course => course.level !== 0);
		if (this.#intermediateDegree) planCourses = addSeminar(planCourses);
		let {taken, inProgress, triedThisYear} = readHistory({planCourses, coursesHistory: source.coursesHistory, offerings: this.#offerings, today: this.#today});
		this.#taken = taken;
		this.#inProgress = inProgress;
		this.#triedThisYear = triedThisYear;
		let {slots, courses} = fillSlots({
			planCourses,
			savedSlots: this.#saved.slots,
			offerings: this.#offerings,
			isStarted: courseCode => taken.has(courseCode) || inProgress.has(courseCode),
		});
		this.#slots = slots;
		this.#courses = new Map(courses.map(course => [course.courseCode, course]));
	}

	get saved() {
		return this.#saved;
	}

	// ----- Courses

	// The courses of the plan, with the places for electives included.
	getCourses() {
		return [...this.#courses.values()];
	}

	// The ones you can plan: no electives, except for the ones in their places.
	getMainCourses() {
		return this.getCourses().filter(course => !course.elective || this.getSlot(course.courseCode));
	}

	// The ones you need to finish. The seminar is only for the título intermedio, so it does not count.
	getRequiredCodes() {
		return this.getMainCourses().filter(course => !course.isOptional).map(course => course.courseCode);
	}

	isOptional(courseCode) {
		return !!this.#courses.get(courseCode)?.isOptional;
	}

	getName(courseCode) {
		return this.#courses.get(courseCode)?.courseName || courseCode;
	}

	getSlot(courseCode) {
		return this.#slots.find(slot => (slot.courseCode || slot.id) === courseCode);
	}

	// What all the electives of a place ask for.
	getSlotDependencies(courseCode) {
		return getSlotDependencies(this.getSlot(courseCode));
	}

	getSlotOptions(courseCode) {
		return getSlotOptions(this.getSlot(courseCode), this.#slots, this.#offerings);
	}

	// ----- When

	// When you took it for real, or null.
	getTaken(courseCode) {
		return this.#taken.get(courseCode)?.taken || null;
	}

	// When you passed it for real, or null.
	getPassed(courseCode) {
		return this.#taken.get(courseCode)?.passed || null;
	}

	// How it is for real, no matter what you planned: PASSED, SIGNED, IN_PROGRESS or null.
	getStatus(courseCode) {
		if (this.getPassed(courseCode)) return "PASSED";
		if (this.#taken.has(courseCode)) return "SIGNED";
		return this.#inProgress.has(courseCode) ? "IN_PROGRESS" : null;
	}

	// Signed but the final exam is still missing.
	owesFinalExam(courseCode) {
		return this.#taken.has(courseCode) && !this.getPassed(courseCode);
	}

	isInProgress(courseCode) {
		return this.#inProgress.has(courseCode) && !this.#getSavedMoment(courseCode);
	}

	#getKey(courseCode) {
		return this.getSlot(courseCode)?.id || courseCode;
	}

	#getSavedMoment(courseCode) {
		let saved = this.#saved.planned[this.#getKey(courseCode)];
		// If it was the course and now you owe the final exam, that date is old news.
		return saved && !!saved.isFinalExam === this.owesFinalExam(courseCode) ? {year: saved.year, period: saved.period} : null;
	}

	// When you are going to take it, or its final exam if you owe it. Courses in progress count as planned for now.
	getPlanned(courseCode) {
		if (this.getPassed(courseCode)) return null;
		return this.#getSavedMoment(courseCode) || this.#inProgress.get(courseCode) || null;
	}

	// If you can choose when. What is already done can not be moved.
	canPlan(courseCode) {
		let course = this.#courses.get(courseCode);
		if (!course || this.getPassed(courseCode)) return false;
		return !course.elective || !this.#slots.length || !!this.getSlot(courseCode);
	}

	// If it has a date that was chosen by hand.
	canUnplan(courseCode) {
		return !!this.#getSavedMoment(courseCode);
	}

	// When you will have it signed, as a number that can be compared.
	getSignedStep(courseCode) {
		let moment = this.getTaken(courseCode) || this.getPlanned(courseCode);
		return moment ? getEnd(moment) : NEVER;
	}

	// The same for having it passed.
	getPassedStep(courseCode) {
		let moment = this.getPassed(courseCode) || this.getPlanned(courseCode);
		return moment ? getEnd(moment) : NEVER;
	}

	getDependencies(courseCode, kind) {
		return (this.#courses.get(courseCode)?.dependencies || []).filter(dependency => dependency.kind === kind && dependency.courseCode !== courseCode);
	}

	#isMetBefore({requirement, courseCode}, step) {
		return (requirement === "PASSED" ? this.getPassedStep(courseCode) : this.getSignedStep(courseCode)) < step;
	}

	// What would be missing if you did it in that moment.
	getMissing(courseCode, moment) {
		if (!this.owesFinalExam(courseCode)) return this.getDependencies(courseCode, "REGISTER").filter(dependency => !this.#isMetBefore(dependency, getStart(moment)));
		// Ordenanza 1549, 7.2.2: the final exam asks for nothing until one ciclo lectivo after the course.
		if (moment.year - this.getTaken(courseCode).year <= 1) return [];
		return this.getDependencies(courseCode, "TAKE_FINAL_EXAM")
			.filter(dependency => dependency.requirement === "PASSED")
			.filter(dependency => !this.#isMetBefore(dependency, getStart(moment)));
	}

	#isLate(courseCode) {
		return !this.isInProgress(courseCode) && getEnd(this.getPlanned(courseCode)) < getCurrentStep(this.#today);
	}

	// Why the plan for a course does not work, or null if it is fine. It gives the reason, and the page puts the words.
	getConflict(courseCode) {
		let moment = this.getPlanned(courseCode);
		if (!moment) return null;
		if (this.#isLate(courseCode)) return {reason: "LATE"};
		let isSummerCourse = code => !this.owesFinalExam(code) && isSameMoment(this.getPlanned(code), moment);
		if (moment.period === FEBRUARY && isSummerCourse(courseCode) && this.getMainCourses().some(course => course.courseCode !== courseCode && isSummerCourse(course.courseCode))) {
			return {reason: "SUMMER_SCHOOL_FULL"};
		}
		let missingForDegree = this.#isSeminar(courseCode) ? this.#getIntermediateCourses().filter(course => this.getPassedStep(course.courseCode) > getEnd(moment)) : [];
		if (missingForDegree.length) return {reason: "MISSING_FOR_DEGREE", courses: missingForDegree};
		let missing = this.getMissing(courseCode, moment);
		return missing.length ? {reason: "MISSING_DEPENDENCIES", dependencies: missing} : null;
	}

	#isSeminar(courseCode) {
		return !!this.#intermediateDegree && isSeminar(this.#courses.get(courseCode));
	}

	// Everything the título intermedio asks for, besides the seminar.
	#getIntermediateCourses() {
		let courses = this.getMainCourses();
		return this.#intermediateDegree.courses
			.map(courseName => courses.find(course => isSameCourse(course, {courseName})))
			.filter(course => !!course && !isSeminar(course))
			.concat(courses.filter(course => course.elective && course.level === this.#intermediateDegree.elective.level));
	}

	// Once the classes are over there is only february left. Tells what you could do then.
	getFebruaryOptions() {
		if (getCurrentStep(this.#today) !== getEndOfYear(this.getCurrentYear())) return {finalExams: [], courses: []};
		let codes = this.getMainCourses().map(course => course.courseCode);
		return {
			finalExams: codes.filter(courseCode => this.owesFinalExam(courseCode)),
			courses: codes.filter(courseCode => !this.#taken.has(courseCode) && this.canGoToSummerSchool(courseCode, this.getCurrentYear() + 1)),
		};
	}

	getConflicts() {
		return this.getCourses().map(course => course.courseCode).filter(courseCode => this.getConflict(courseCode));
	}

	// The moments you can choose in a calendar year. Past ones are out.
	getOptions(courseCode, calendarYear) {
		let course = this.#courses.get(courseCode);
		let periods = [...this.#offerings.getPeriods(course)];
		if (this.owesFinalExam(courseCode)) periods = [FIRST, SECOND, FEBRUARY];
		else if (this.canGoToSummerSchool(courseCode, calendarYear)) periods.push(FEBRUARY);
		return periods
			.map(period => fromCalendarYear(calendarYear, period))
			.filter(moment => getEnd(moment) >= getCurrentStep(this.#today));
	}

	// Only for some courses, right after the year you took them.
	canGoToSummerSchool(courseCode, calendarYear) {
		return this.#triedThisYear.has(courseCode)
			&& calendarYear === getCicloLectivo(this.#today) + 1
			&& this.#offerings.isInSummerSchool(this.#courses.get(courseCode), calendarYear);
	}

	// The calendar years you can choose from.
	getOptionYears(courseCode) {
		return this.getFutureYears().filter(year => this.getOptions(courseCode, year).length);
	}

	getFutureYears() {
		let currentYear = this.getCurrentYear();
		let lastYear = Math.max(...this.#getPlannedMoments().map(getCalendarYear), currentYear + 7);
		return Array.from({length: lastYear - currentYear + 1}, (_, i) => currentYear + i);
	}

	// ----- Years

	getCurrentYear() {
		return getCicloLectivo(this.#today);
	}

	#getPlannedMoments() {
		return this.getCourses().map(course => this.getPlanned(course.courseCode)).filter(moment => !!moment);
	}

	// All the years with something in them, and the current one.
	getYears() {
		let taken = [...this.#taken.values()].flatMap(({taken, passed}) => [taken, passed]).filter(moment => !!moment);
		return [...new Set([this.getCurrentYear(), ...taken.concat(this.#getPlannedMoments()).map(moment => moment.year)])].sort((a, b) => a - b);
	}

	// If you take the course that year, for real or as planned.
	isTakenIn(courseCode, year) {
		return (this.getTaken(courseCode) || this.getPlanned(courseCode))?.year === year;
	}

	// If the course, and not its final exam, is planned for that calendar year.
	isPlannedIn(courseCode, calendarYear) {
		let planned = this.getPlanned(courseCode);
		return !!planned && !this.getTaken(courseCode) && getCalendarYear(planned) === calendarYear;
	}

	// The best moment to take a course in a calendar year and what would be missing, if the rest goes as planned.
	// There is none if you would already have it by then.
	getChoiceIn(courseCode, calendarYear) {
		if (this.getTaken(courseCode) || !this.canPlan(courseCode) || this.isOptional(courseCode)) return null;
		let planned = this.getPlanned(courseCode);
		if (planned && getCalendarYear(planned) < calendarYear && !this.getConflict(courseCode)) return null;
		let choices = this.getOptions(courseCode, calendarYear).map(moment => ({moment, missing: this.getMissing(courseCode, moment)}));
		return choices.find(({missing}) => !missing.length) || choices.at(-1) || null;
	}

	// If at the end of that year the course has a plan that does not work.
	isInConflictAt(courseCode, year) {
		let moment = this.getPlanned(courseCode);
		return !!moment && getEnd(moment) <= getEndOfYear(year) && !!this.getConflict(courseCode);
	}

	// ----- Changes

	#with(saved) {
		return new CoursePlan(this.#source, {...this.#saved, ...saved});
	}

	// Moves a course, or its final exam if you owe it. Without a moment it goes out of the plan.
	withMoment(courseCode, moment) {
		let {[this.#getKey(courseCode)]: _, ...planned} = this.#saved.planned;
		if (moment) planned[this.#getKey(courseCode)] = {year: moment.year, period: moment.period, ...(this.owesFinalExam(courseCode) ? {isFinalExam: true} : {})};
		return this.#with({planned});
	}

	// Chooses the elective for a place. Without one it goes back to undefined.
	withElective(slotId, courseCode) {
		let {[slotId]: _, ...slots} = this.#saved.slots;
		if (courseCode) slots[slotId] = courseCode;
		return this.#with({slots});
	}

	withoutPlan() {
		return this.#with({planned: {}, slots: {}});
	}

	withHistory(coursesHistory) {
		return new CoursePlan({...this.#source, coursesHistory}, this.#saved);
	}
}
