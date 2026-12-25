import {isSameCourse} from './CourseNicknames.js';

// Courses that only exist in one plan, as code and name.
const UNIQUE_COURSES = {
	"K23": [
		{courseCode: "232010", courseName: "Lógica y Estructuras Discretas"},
		{courseCode: "232011", courseName: "Sistemas y Procesos de Negocio"},
	],
};

// Says which of the plans we have data for is yours. If the code is not the one we expect, it looks at the courses.
export function findPlanId(planCode, planCourses) {
	if (Object.hasOwn(UNIQUE_COURSES, planCode)) return planCode;
	return Object.keys(UNIQUE_COURSES).find(planId => UNIQUE_COURSES[planId].every(unique => planCourses.some(course => isSameCourse(course, unique)))) || null;
}
