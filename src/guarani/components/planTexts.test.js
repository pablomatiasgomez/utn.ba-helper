import {getConflictText, getNewsText} from './planTexts.js';

describe('planTexts', () => {
	const NAMES = {1: "Física I", 2: "Paradigmas de Programación"};
	let createPlan = conflict => ({getName: courseCode => NAMES[courseCode], owesFinalExam: courseCode => courseCode === "1", getConflict: () => conflict});

	it('puts the reason of a conflict in words', () => {
		expect(getConflictText(createPlan(null), "3")).toBe("");
		expect(getConflictText(createPlan({reason: "LATE"}), "3")).toBe("Ese período ya pasó y no figura en tu historia académica.");
		expect(getConflictText(createPlan({reason: "MISSING_FOR_DEGREE", courses: [{isPlaceholder: true, courseName: "Electiva de 3.er nivel"}, {courseName: "Sistemas y Procesos de Negocio"}]}), "3"))
			.toBe("Se rinde con todo lo demás del título aprobado. Falta: Electiva de 3.er nivel, SyPN.");
		expect(getConflictText(createPlan({reason: "MISSING_DEPENDENCIES", dependencies: [{requirement: "PASSED", courseCode: "1"}, {requirement: "PASSED", courseCode: "2"}, {requirement: "SIGNED", courseCode: "2"}]}), "3"))
			.toBe("Antes te falta rendir el final de Física I, aprobar Paradigmas de Programación y firmar Paradigmas de Programación.");
	});

	it('puts what changed in words', () => {
		expect(getNewsText(createPlan(), {courseCode: "1", status: "PASSED"})).toBe("Física I: aprobada");
		expect(getNewsText(createPlan(), {courseCode: "2", status: null})).toBe("Paradigmas de Programación: ya no figura en curso, hay que volver a ubicarla");
	});
});
