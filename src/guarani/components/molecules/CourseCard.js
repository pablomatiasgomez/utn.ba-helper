import './CourseCard.css';

import {attributes} from '../attributes.js';
import {getCourseLabel} from '../../plan/CourseNicknames.js';
import {escapeHtml} from '../../Html.js';

// A course of the plan. Nickname and status go on top, then the name, and below whatever each page wants to add.
export function CourseCard({course, status, backgroundColor, color, isHidden, url, details = ""}) {
	let {courseCode, courseName, level} = course;
	return `<div${attributes({
		class: `course level-${level}${isHidden ? " hidden" : ""}`,
		"data-course-code": courseCode,
		style: `background-color:${backgroundColor};color:${color}`,
	})}>
		<div class="top"><div class="text-small"><span${attributes({class: "label", title: `Código ${courseCode}`})}>[${escapeHtml(getCourseLabel(course))}]</span> <span class="status">${escapeHtml(status)}</span></div></div>
		<div class="text-medium">${escapeHtml(courseName)}<a${attributes({class: "no-ajax", href: url, target: "_blank", "aria-label": `Resultados de encuestas de ${courseName}`})}>&#x2197;</a></div>
		${details}
	</div>`;
}
