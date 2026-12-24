import {getCicloLectivo} from '../CicloLectivo.js';
import {getCourseMoment, getEnd, getFinalExamMoment, getInProgressMoment} from './Moment.js';

const byDate = (a, b) => a.date - b.date;

// Reads your history and tells when you took and passed each course, what you are taking now and what you tried this year.
export function readHistory({planCourses, coursesHistory: {courses, finalExams}, offerings, today}) {
	let currentYear = getCicloLectivo(today);
	let takenByCode = new Map();
	let inProgress = new Map();
	let triedThisYear = new Set();
	planCourses.forEach(course => {
		let periods = offerings.getPeriods(course);
		let isSameCourse = entry => entry.courseCode === course.courseCode;
		let entries = courses.filter(isSameCourse).sort(byDate);
		let signed = entries.filter(entry => entry.isPassed).at(-1);
		let exam = finalExams.filter(isSameCourse).filter(entry => entry.isPassed).sort(byDate)[0];

		if (signed || exam) {
			// Without a course entry (e.g. an equivalencia) the exam is the only date we have.
			let taken = getCourseMoment((signed || exam).date, periods);
			let isPromoted = exam && (!signed || exam.date <= signed.date);
			let passed = null;
			if (exam) passed = isPromoted ? taken : getFinalExamMoment(exam.date);
			if (passed && getEnd(passed) < getEnd(taken)) passed = taken;
			takenByCode.set(course.courseCode, {taken, passed});
			return;
		}
		let last = entries.at(-1);
		if (last?.isInProgress) inProgress.set(course.courseCode, getInProgressMoment(last.date, periods, today));
		if (last && (last.isInProgress ? getCicloLectivo(last.date) : getCourseMoment(last.date, periods).year) === currentYear) triedThisYear.add(course.courseCode);
	});
	return {taken: takenByCode, inProgress, triedThisYear};
}
