import './FinalExamCard.css';

import {attributes} from '../attributes.js';
import {escapeHtml} from '../../Html.js';

const PILL_COUNT = 60; // More than what fits, the extra ones are hidden.

// The final exam as its own little card. While it has no date it hangs from its course like a ticket you can tear off.
export function FinalExamCard({courseCode, courseName, isPassed, isStub, isEditable, conflict, periodText, description}) {
	let content = `${conflict ? "⚠ " : ""}Final ${escapeHtml(courseName)}`;
	return `<div${attributes({
		class: `course uh-final-exam${isPassed ? " passed" : ""}${isStub ? " stub" : ""}${conflict ? " conflict" : ""}`,
		"data-course-code": courseCode,
		role: "group",
		"aria-label": description,
		title: conflict || periodText,
	})}>
		${isStub ? `<span class="perforation" aria-hidden="true">${"<i></i>".repeat(PILL_COUNT)}</span>` : ""}
		${isEditable ? `<button type="button" class="name" data-action="plan">${content}</button>` : `<div class="name">${content}</div>`}
	</div>`;
}
