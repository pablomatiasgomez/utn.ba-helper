import {getEndOfYear} from './Moment.js';

// Makes up a history from a plan. It has the same shape as the real one, so the plan table can draw it without knowing.
function getHistoryUntil(plan, end, year, isAlwaysIn) {
	let entry = courseCode => ({courseCode, isPassed: true, isInProgress: false, isAbsent: false, isExpired: false});
	let codes = plan.getCourses().map(course => course.courseCode);
	return {
		courses: codes.filter(courseCode => isAlwaysIn(plan.getTaken(courseCode)) || plan.getSignedStep(courseCode) <= end).map(entry),
		finalExams: codes.filter(courseCode => isAlwaysIn(plan.getPassed(courseCode)) || plan.getPassedStep(courseCode) <= end).map(entry),
		endOfYear: year,
	};
}

// How your history would look at the end of a year, if everything goes as planned.
export function getHistoryAt(plan, year) {
	return getHistoryUntil(plan, getEndOfYear(year), year, () => false);
}

// The same, but right before a calendar year starts. What you really did is always there.
export function getHistoryBefore(plan, calendarYear) {
	return getHistoryUntil(plan, getEndOfYear(calendarYear - 1) - 1, calendarYear - 1, moment => !!moment);
}
