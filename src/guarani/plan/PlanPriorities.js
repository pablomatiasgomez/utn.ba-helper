import {getEnd, getNextMoment, getStart} from './Moment.js';

// The year you finish. If you give it a course, it pretends you fail it and pushes everything that needs it.
function getEndYear(plan, failedCode) {
	let steps = new Map();
	let resolve = courseCode => {
		if (steps.has(courseCode)) return steps.get(courseCode);
		steps.set(courseCode, {signed: -1, passed: -1}); // In case two courses ask for each other.
		let taken = plan.getTaken(courseCode);
		let moment = plan.getPlanned(courseCode);
		let result = {signed: -1, passed: -1};
		if (taken) {
			let passed = plan.getPassed(courseCode) || moment;
			result = {signed: getEnd(taken), passed: passed ? getEnd(passed) + (courseCode === failedCode ? 1 : 0) : -1};
		} else if (moment) {
			if (courseCode === failedCode) moment = getNextMoment(moment);
			let needed = Math.max(-1, ...plan.getDependencies(courseCode, "REGISTER").map(dependency => {
				let steps = resolve(dependency.courseCode);
				return dependency.requirement === "PASSED" ? steps.passed : steps.signed;
			}));
			while (needed >= getStart(moment)) moment = getNextMoment(moment);
			result = {signed: getEnd(moment), passed: getEnd(moment)};
		}
		steps.set(courseCode, result);
		return result;
	};
	return Math.floor(Math.max(0, ...plan.getRequiredCodes().map(courseCode => resolve(courseCode).passed)) / 3);
}

// The courses that delay the end if you fail them. It only makes sense once everything has a date.
export function getPriorities(plan) {
	let codes = plan.getRequiredCodes();
	let pendingCount = codes.filter(courseCode => !plan.getTaken(courseCode) && !plan.getPlanned(courseCode)).length;
	if (pendingCount) return {pendingCount, delays: new Map()};
	let endYear = getEndYear(plan);
	let delays = codes.filter(courseCode => plan.getPlanned(courseCode))
		.map(courseCode => [courseCode, getEndYear(plan, courseCode)])
		.filter(([, delayedYear]) => delayedYear > endYear);
	return {pendingCount, endYear, delays: new Map(delays)};
}
