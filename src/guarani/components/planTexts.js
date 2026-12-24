import {getCourseLabel} from '../plan/CourseNicknames.js';
import {joinNames} from '../Text.js';

const NEWS_TEXTS = {PASSED: "aprobada", SIGNED: "firmada, falta el final", IN_PROGRESS: "en curso"};

const CONFLICT_TEXTS = {
	LATE: () => "Ese período ya pasó y no figura en tu historia académica.",
	SUMMER_SCHOOL_FULL: () => "En la escuela de verano se puede cursar una sola materia.",
	MISSING_FOR_DEGREE: ({courses}) => `Se rinde con todo lo demás del título aprobado. Falta: ${courses.map(course => course.isPlaceholder ? course.courseName : getCourseLabel(course)).join(", ")}.`,
	MISSING_DEPENDENCIES: ({dependencies}, plan) => `Antes te falta ${joinNames([...new Set(dependencies.map(dependency => getDependencyText(plan, dependency)))])}.`,
};

function getDependencyText(plan, {requirement, courseCode}) {
	let name = plan.getName(courseCode);
	if (requirement === "SIGNED") return `firmar ${name}`;
	return `${plan.owesFinalExam(courseCode) ? "rendir el final de" : "aprobar"} ${name}`;
}

// Puts in words why the plan for a course does not work. It is empty if it is fine.
export function getConflictText(plan, courseCode) {
	let conflict = plan.getConflict(courseCode);
	return conflict ? CONFLICT_TEXTS[conflict.reason](conflict, plan) : "";
}

// Puts in words what changed in a course since the last time.
export function getNewsText(plan, {courseCode, status}) {
	return `${plan.getName(courseCode)}: ${NEWS_TEXTS[status] || "ya no figura en curso, hay que volver a ubicarla"}`;
}
