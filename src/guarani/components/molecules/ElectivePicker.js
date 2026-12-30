import './ElectivePicker.css';

import {attributes} from '../attributes.js';
import {Button} from '../atoms/Button.js';
import {escapeHtml} from '../../Html.js';

const getText = ({signed, passed}) => [
	signed.length ? `regularizadas ${signed.join(", ")}` : "",
	passed.length ? `aprobadas ${passed.join(", ")}` : "",
].filter(text => !!text).join("; ");

// The list of electives for one place, grouped by area. Requirements are {signed, passed}, with the nicknames.
// You can not pick the same one twice.
export function ElectivePicker({name, hours, requirements, areas, hasElective}) {
	let common = getText(requirements);
	let getExtra = course => getText(course.extraRequirements) ? `<small>Además pide ${escapeHtml(getText(course.extraRequirements))}</small>` : "";
	let getOption = course => `<button${attributes({
		type: "button",
		"data-elective": course.courseCode,
		"aria-pressed": String(course.isSelected),
		disabled: course.isTaken,
	})}>${escapeHtml(course.courseName)}${course.isTaken ? "<small>Ya elegida</small>" : ""}${getExtra(course)}</button>`;
	return `<div class="uh-elective-picker">
		<h4>${escapeHtml(name)}</h4>
		<p>${hours} h semanales, un cuatrimestre.${common ? ` Todas piden ${escapeHtml(common)}.` : ""}</p>
		<div class="options">${areas.map(({area, courses}) => `<h5>${escapeHtml(area)}</h5>${courses.map(getOption).join("")}`).join("")}</div>
		${hasElective ? Button({text: "Dejar sin definir", "data-elective": ""}) : ""}
	</div>`;
}
