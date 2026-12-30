import {getCourseLabel} from '../CourseNicknames.js';
import {resolveCourseStatuses} from '../CourseStatuses.js';

// How each status looks in the files. The icon is there so it also works in black and white.
export const STATUSES = {
	PASSED: {text: "Aprobada", icon: "tick", border: "#55bb55", background: "#e9f6e9"},
	SIGNED: {text: "Falta el final", icon: "final", border: "#ffcc00", background: "#fff8d9"},
	IN_PROGRESS: {text: "Cursando", icon: "clock", border: "#ff8c42", background: "#fff0e6"},
	CAN_REGISTER: {text: "Puede cursar", icon: "circle", border: "#5555bb", background: "#ededf8"},
	BLOCKED: {text: "Bloqueada", icon: "blocked", border: "#7e7e7e", background: "#f3f3f3"},
	CONFLICT: {text: "Conflicto", icon: "warning", border: "#b3211c", background: "#fbe9e8"},
};
const SHORT_PERIODS = {ANNUAL: "A", FEB: "F"};
const LONG_PERIODS = {ANNUAL: "Anual", FEB: "Feb"};

function getStatus(course) {
	if (course.conflict) return "CONFLICT";
	if (course.isPassed) return "PASSED";
	if (course.isInProgress) return "IN_PROGRESS";
	if (course.isSigned) return "SIGNED";
	return course.canRegister ? "CAN_REGISTER" : "BLOCKED";
}

// A date is {year, period, isVague}. Vague ones only have the year, because the rest is a guess.
export function getShortDate({year, period, isVague}) {
	return isVague ? String(year) : `${SHORT_PERIODS[period] || period} ${year}`;
}

// Same as the short one but without the year, for when the column already says it.
export function getShortPeriod({period, isVague}) {
	return isVague ? "" : SHORT_PERIODS[period] || period;
}

export function getLongDate({year, period, isVague}) {
	return isVague ? String(year) : `${LONG_PERIODS[period] || period} ${year}`;
}

// Gets the plan ready to be exported. The schedule is what you planned, and it is null if there is no planner in the page.
// Electives you did not start stay out, there are too many of them. With a planner, the ones you chose are in.
export function getExportData({planCode, planCourses, coursesHistory, schedule, date}) {
	let sourceCourses = schedule ? schedule.courses : planCourses.filter(course => course.level !== 0);
	let namesByCode = new Map([...planCourses, ...sourceCourses].map(course => [course.courseCode, course.courseName]));
	let {courses, hasCourse} = resolveCourseStatuses(sourceCourses, coursesHistory);
	let getDependencies = (course, requirement) => course.dependencies
		.filter(dependency => dependency.kind === "REGISTER" && dependency.requirement === requirement)
		.map(({courseCode}) => ({label: getCourseLabel({courseCode, courseName: namesByCode.get(courseCode)}), isMet: hasCourse(requirement, courseCode)}));
	let requiredCourses = courses.filter(course => schedule ? course.isRequired : !course.elective);
	return {
		planCode,
		date,
		hasSchedule: !!schedule,
		endYear: schedule?.endYear || null,
		passedCount: requiredCourses.filter(course => course.isPassed).length,
		totalCount: requiredCourses.length,
		courses: courses
			.map(course => ({
				courseCode: course.isPlaceholder ? "" : course.courseCode,
				label: course.isPlaceholder ? "" : getCourseLabel(course),
				courseName: course.courseName,
				level: course.level,
				isElective: !!course.elective,
				isExpired: course.isExpired,
				isPassed: !!course.isPassed,
				status: getStatus(course),
				signedDependencies: getDependencies(course, "SIGNED"),
				passedDependencies: getDependencies(course, "PASSED"),
				taken: course.taken || null,
				finalExam: course.finalExam || null,
				planned: course.planned || null,
				conflict: course.conflict || "",
				isPriority: !!course.isPriority,
			}))
			.filter(course => schedule || !course.isElective || ["PASSED", "SIGNED", "IN_PROGRESS"].includes(course.status))
			.sort((a, b) => a.level - b.level || a.isElective - b.isElective),
	};
}

// Keeps everything or just what is left to pass.
export function filterCourses(courses, content) {
	return content === "pending" ? courses.filter(course => !course.isPassed) : courses;
}

// If you already took it and what is left is the final exam.
export function owesFinalExam(course) {
	return !!course.taken && !course.isPassed;
}
