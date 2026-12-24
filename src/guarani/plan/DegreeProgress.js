import {isSameCourse} from './CourseNicknames.js';

// Tells what is done and what is missing for a degree or certification.
// If a course is not in the plan we count it as missing, better than saying it is done without knowing.
export function checkDegreeRequirement(requirement, planCourses, passedCourseCodes) {
	let isPassed = course => passedCourseCodes.includes(course.courseCode);

	let mandatoryCourses = planCourses.filter(course => !course.elective);
	let requiredCourses = requirement.courses.map(courseName => mandatoryCourses.find(course => isSameCourse(course, {courseName})) || {courseName});
	let missingCourses = requiredCourses.filter(course => !course.courseCode || !isPassed(course));

	let electives = [];
	let isElectiveMissing = false;
	let chosenElective = null;
	if (requirement.elective) {
		let {names, level} = requirement.elective;
		let isUseful = course => names ? names.some(courseName => isSameCourse(course, {courseName})) : course.level === level;
		let usefulElectives = planCourses.filter(course => course.elective && !course.isPlaceholder && isUseful(course));
		let passedElectives = usefulElectives.filter(isPassed);
		isElectiveMissing = !passedElectives.length;
		// If there is a planner, some electives are already chosen and the rest are places without one.
		let chosenElectives = usefulElectives.filter(course => course.isChosen);
		if (isElectiveMissing) chosenElective = chosenElectives[0] || null;
		let places = planCourses.filter(course => course.isPlaceholder && (names || course.level === level));
		electives = [passedElectives, chosenElectives].find(courses => courses.length) || usefulElectives.concat(places);
	}

	let totalCount = requiredCourses.length + (requirement.elective ? 1 : 0);
	let missingCount = missingCourses.length + (isElectiveMissing ? 1 : 0);
	return {
		courseCodes: requiredCourses.concat(electives).map(course => course.courseCode).filter(courseCode => !!courseCode),
		missingCourses,
		isElectiveMissing,
		chosenElective,
		totalCount,
		passedCount: totalCount - missingCount,
		isCompleted: missingCount === 0,
	};
}
