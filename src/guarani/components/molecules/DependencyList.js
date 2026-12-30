import './DependencyList.css';

import {attributes} from '../attributes.js';
import {DependencyCode} from '../atoms/DependencyCode.js';
import {getCourseLabel} from '../../plan/CourseNicknames.js';

const REQUIREMENTS = [
	{requirement: "SIGNED", label: "Regularizadas"},
	{requirement: "PASSED", label: "Aprobadas"},
];

// What a course asks for before taking it. Once you only owe the final exam, it shows what the exam asks for.
export function DependencyList({course, courseNamesByCode, hasCourse}) {
	// Signing a course to take its own final is obvious.
	let getDependencies = kind => course.dependencies.filter(dependency => dependency.kind === kind && dependency.courseCode !== course.courseCode);
	let owesFinalExam = course.isSigned && !course.isPassed;
	let dependencies = getDependencies(owesFinalExam ? "TAKE_FINAL_EXAM" : "REGISTER");

	let isTabStop = true; // All the codes of a course are one tab stop, then you move with the arrows.
	let rows = REQUIREMENTS.map(({requirement, label}) => {
		let codes = dependencies.filter(dependency => dependency.requirement === requirement).map(({courseCode}) => {
			let html = DependencyCode({courseCode, courseName: courseNamesByCode[courseCode], isMet: hasCourse(requirement, courseCode), isTabStop});
			isTabStop = false;
			return html;
		});
		return codes.length ? `<div>${label}${owesFinalExam ? " para el final" : ""}: ${codes.join(" ")}</div>` : "";
	}).join("");
	if (!rows) return "";

	let finalExamText = REQUIREMENTS.map(({requirement, label}) => {
		let labels = getDependencies("TAKE_FINAL_EXAM").filter(dependency => dependency.requirement === requirement)
			.map(({courseCode}) => getCourseLabel({courseCode, courseName: courseNamesByCode[courseCode]}));
		return labels.length ? `${label.toLowerCase()} ${labels.join(", ")}` : "";
	}).filter(text => !!text).join("; ");
	return `<div${attributes({class: "uh-dependency-list", title: !owesFinalExam && finalExamText ? `Para rendir el final: ${finalExamText}` : null})}>${rows}</div>`;
}
