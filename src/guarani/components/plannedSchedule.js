import {getCalendarYear} from '../plan/Moment.js';
import {getPriorities} from '../plan/PlanPriorities.js';
import {getConflictText} from './planTexts.js';

// What the rest of the page can know about your plan, with nothing left to figure out.
export function getPlannedSchedule(plan, {isByYear, isPendingOnly}) {
	let {pendingCount, endYear, delays} = getPriorities(plan);
	let toDate = moment => moment && {year: getCalendarYear(moment), period: moment.period, isVague: !!moment.isVague};
	let requiredCodes = new Set(plan.getRequiredCodes());
	let courses = plan.getCourses().filter(({courseCode}) => requiredCodes.has(courseCode) || plan.getTaken(courseCode) || plan.getPlanned(courseCode));
	return {
		isByYear,
		isPendingOnly,
		endYear: pendingCount ? null : endYear,
		courses: courses.map(course => ({
			...course,
			isRequired: requiredCodes.has(course.courseCode),
			taken: toDate(plan.getTaken(course.courseCode)),
			// Only if it was passed with a final exam, and not along with the course.
			finalExam: plan.getPassed(course.courseCode) !== plan.getTaken(course.courseCode) ? toDate(plan.getPassed(course.courseCode)) : null,
			planned: toDate(plan.getPlanned(course.courseCode)),
			conflict: getConflictText(plan, course.courseCode),
			isPriority: delays.has(course.courseCode),
		})),
	};
}
