import {getEndOfYear} from './Moment.js';

// How many courses you have in each situation at the end of a year, if everything goes as planned.
export function getCountsAt(plan, year) {
	let end = getEndOfYear(year);
	return {
		taken: plan.getRequiredCodes().filter(courseCode => plan.isTakenIn(courseCode, year)).length,
		...getCounts(plan, {
			isSigned: courseCode => plan.getSignedStep(courseCode) <= end,
			isPassed: courseCode => plan.getPassedStep(courseCode) <= end,
			isInProgress: () => false,
		}),
	};
}

// The same, but for how you really are today.
export function getCurrentCounts(plan) {
	return getCounts(plan, {
		isSigned: courseCode => !!plan.getTaken(courseCode),
		isPassed: courseCode => !!plan.getPassed(courseCode),
		isInProgress: courseCode => plan.getStatus(courseCode) === "IN_PROGRESS",
	});
}

function getCounts(plan, {isSigned, isPassed, isInProgress}) {
	let codes = plan.getRequiredCodes();
	let isMet = ({requirement, courseCode}) => requirement === "PASSED" ? isPassed(courseCode) : isSigned(courseCode);
	return {
		passed: codes.filter(isPassed).length,
		finalExams: codes.filter(courseCode => isSigned(courseCode) && !isPassed(courseCode)).length,
		enabled: codes.filter(courseCode => !isSigned(courseCode) && !isInProgress(courseCode) && plan.getDependencies(courseCode, "REGISTER").every(isMet)).length,
	};
}

// What you could take in a calendar year, besides what is already planned for it.
export function getCountsIn(plan, calendarYear) {
	let codes = plan.getRequiredCodes();
	let planned = codes.filter(courseCode => plan.isPlannedIn(courseCode, calendarYear));
	return {
		planned: planned.length,
		enabled: codes.filter(courseCode => !planned.includes(courseCode) && plan.getChoiceIn(courseCode, calendarYear)?.missing.length === 0).length,
	};
}
