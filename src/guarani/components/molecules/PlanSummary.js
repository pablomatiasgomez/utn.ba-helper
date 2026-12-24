import {escapeHtml} from '../../Html.js';
import {count, joinNames} from '../../Text.js';
import {getCountsAt, getCountsIn, getCurrentCounts} from '../../plan/PlanCounts.js';

// Once the classes are over, reminds you what is left to do in february.
function getFebruaryText(plan) {
	let {finalExams, courses} = plan.getFebruaryOptions();
	let getNames = codes => codes.map(courseCode => plan.getName(courseCode));
	let options = [
		finalExams.length ? `rendir ${joinNames(getNames(finalExams))}` : "",
		courses.length ? `cursar ${joinNames(getNames(courses), "o")} si cumplís las condiciones de la escuela de verano` : "",
	].filter(text => !!text);
	let currentYear = plan.getCurrentYear();
	return options.length ? ` Del ciclo ${currentYear} queda febrero de ${currentYear + 1}: podés ${options.join(", y ")}.` : "";
}

const getCountsText = ({passed, finalExams, enabled}) => `${count(passed, "aprobada", "aprobadas")}, ${count(finalExams, "final pendiente", "finales pendientes")}, ${count(enabled, "materia habilitada", "materias habilitadas")} para cursar.`;

// The line under the plan that puts in words what you are looking at.
export function PlanSummary({plan, year, isByYear}) {
	if (isByYear && year === undefined) return `Los colores muestran tu situación de hoy. Para cambiar una materia pendiente de período, arrastrala o tocá su fecha.${escapeHtml(getFebruaryText(plan))}`;
	if (isByYear) {
		let {planned, enabled} = getCountsIn(plan, year);
		return `<b>En ${year} ${planned ? "también " : ""}podrías cursar ${count(enabled, "materia", "materias")}, en azul.</b>${planned ? ` Ya planificaste ${planned}, en naranja.` : ""} Supone que aprobás lo que planificaste para antes.`;
	}
	if (year === undefined) return `<b>Tu situación actual.</b> ${getCountsText(getCurrentCounts(plan))}`;
	let counts = getCountsAt(plan, year);
	let verb = year < plan.getCurrentYear() ? "tenías" : "tendrías";
	return `<b>Ciclo ${year}: ${count(counts.taken, "materia", "materias")} en naranja.</b> Al terminar, con febrero de ${year + 1} incluido, ${verb}: ${getCountsText(counts)}`;
}
