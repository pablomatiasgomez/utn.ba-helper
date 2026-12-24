import {isSameCourse} from './CourseNicknames.js';

// Guarani does not have this one in the plan, because it is only for the título intermedio.
const SEMINAR = {
	courseCode: "SEM",
	courseName: "Seminario Integrador",
	level: 3,
	signed: ["Análisis de Sistemas de Información"],
	passed: ["Sistemas y Procesos de Negocio", "Algoritmos y Estructuras de Datos", "Sintaxis y Semántica de los Lenguajes", "Paradigmas de Programación"],
};

export function isSeminar(course) {
	return isSameCourse(course, SEMINAR);
}

// Adds the seminar to the plan, unless it is already there.
export function addSeminar(planCourses) {
	if (planCourses.some(isSeminar)) return planCourses;
	let {signed, passed, ...seminar} = SEMINAR;
	let getDependencies = (names, requirement) => names
		.map(courseName => planCourses.find(course => isSameCourse(course, {courseName})))
		.filter(course => !!course)
		.map(({courseCode}) => ({kind: "REGISTER", requirement, courseCode}));
	return [...planCourses, {...seminar, elective: false, isOptional: true, dependencies: [
		...getDependencies(signed, "SIGNED"),
		...getDependencies(passed, "PASSED"),
		{kind: "TAKE_FINAL_EXAM", requirement: "SIGNED", courseCode: seminar.courseCode},
	]}];
}
