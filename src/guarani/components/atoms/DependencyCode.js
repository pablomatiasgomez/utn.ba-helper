import './DependencyCode.css';

import {attributes} from '../attributes.js';
import {getCourseLabel} from '../../plan/CourseNicknames.js';
import {escapeHtml} from '../../Html.js';

// The nickname of a required course. It is crossed out once you have it.
export function DependencyCode({courseCode, courseName = "", isMet, isTabStop}) {
	let label = getCourseLabel({courseCode, courseName});
	return `<button${attributes({
		type: "button",
		class: `uh-dependency-code${isMet ? " met" : ""}`,
		tabindex: isTabStop ? 0 : -1,
		"data-dependency-code": courseCode,
		title: `${courseName} (${courseCode})`.trim(),
		"aria-label": `${label}, ${courseName ? `${courseName}, ` : ""}${isMet ? "cumplida" : "pendiente"}`,
	})}>${escapeHtml(label)}</button>`;
}
