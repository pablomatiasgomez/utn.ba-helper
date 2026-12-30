// Crosses the plan with your history and says how you are doing in each course.
export function resolveCourseStatuses(planCourses, coursesHistory) {
	let getPassedCodes = courses => [...new Set(courses.filter(course => course.isPassed).map(course => course.courseCode))];

	// For signed courses we consider both passed and signed, and remove duplicates.
	let passedCourses = getPassedCodes(coursesHistory.finalExams);
	let onlySignedCourses = getPassedCodes(coursesHistory.courses);
	let signedCourses = [...new Set([...passedCourses, ...onlySignedCourses])];
	let inProgressCourses = coursesHistory.courses.filter(course => course.isInProgress).map(course => course.courseCode);
	// A course is only shown as expired when every regularidad we have for it is expired.
	// A later valid one (e.g. a recursada) or an already passed final take precedence.
	let expiredCourses = onlySignedCourses
		.filter(courseCode => !passedCourses.includes(courseCode)) // No final exam for this course
		.filter(courseCode => coursesHistory.courses.filter(course => course.isPassed && course.courseCode === courseCode).every(course => course.isExpired)); // All expired
	let courseRequirementToArray = {
		"SIGNED": signedCourses,
		"PASSED": passedCourses,
	};
	let hasCourse = (requirement, courseCode) => courseRequirementToArray[requirement].includes(courseCode);

	let courses = planCourses.map(course => {
		let meetsDependencies = kind => course.dependencies
			.filter(dependency => dependency.kind === kind)
			.every(dependency => hasCourse(dependency.requirement, dependency.courseCode));
		return {
			...course,
			isSigned: hasCourse("SIGNED", course.courseCode),
			isPassed: hasCourse("PASSED", course.courseCode),
			isInProgress: inProgressCourses.includes(course.courseCode),
			isExpired: expiredCourses.includes(course.courseCode),
			canRegister: meetsDependencies("REGISTER"),
			canTakeFinalExam: meetsDependencies("TAKE_FINAL_EXAM"),
		};
	});
	return {courses, passedCourses, hasCourse};
}
