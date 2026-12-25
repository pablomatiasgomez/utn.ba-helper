import './DegreeSummary.css';

import {escapeHtml} from '../../Html.js';
import {Button} from '../atoms/Button.js';
import {DependencyCode} from '../atoms/DependencyCode.js';

// The text that says how far you are, and the button to ask for the badge once you are done.
// The year is there when you are looking at how the plan ends that year, and not at today.
export function DegreeSummary({requirement, progress, year}) {
	let {missingCourses, isElectiveMissing, chosenElective, passedCount, totalCount, isCompleted} = progress;
	let isTabStop = true;
	let missing = missingCourses.map(course => {
		if (!course.courseCode) return `${escapeHtml(course.courseName)} (no figura en tu plan)`;
		let html = DependencyCode({...course, isMet: false, isTabStop});
		isTabStop = false;
		return html;
	});
	let texts = [`<b>${escapeHtml(requirement.name)}.</b> ${passedCount} de ${totalCount} materias aprobadas${year ? ` al terminar ${escapeHtml(year)}` : ""}.`];
	if (missing.length) texts.push(`Faltan: ${missing.join(", ")}.`);
	if (isElectiveMissing) texts.push(`${missing.length ? "También falta" : "Falta"} ${escapeHtml(requirement.elective.description)}${chosenElective ? ` (${escapeHtml(chosenElective.courseName)} cuenta)` : ""}.`);
	return `
		<div class="uh-degree-summary">
			<div>
				${texts.join(" ")}
				<div class="notes">${escapeHtml(requirement.notes)}</div>
			</div>
			${isCompleted && !year && requirement.requestUrl ? Button({text: "Solicitar insignia", variant: "dark", href: requirement.requestUrl}) : ""}
		</div>
	`;
}
