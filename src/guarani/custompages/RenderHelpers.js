import {Consts} from '../Consts.js';
import {CustomPages} from './CustomPages.js';

const HTML_ESCAPES = {"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"};

/**
 * Escapes a value so it can be safely interpolated into HTML text or a quoted attribute.
 * Must be used for any value that does not come from the extension itself (our API, Guaraní, kolla, the URL, etc.),
 * as the generated HTML is inserted in the page and any injected handler (e.g. onerror) would run in the page context.
 */
export function escapeHtml(value) {
	return String(value).replace(/[&<>"']/g, char => HTML_ESCAPES[char]);
}

export function getSchedulesAsString(schedules) {
	if (!schedules) return "-";
	return schedules
		.map(schedule =>
			Consts.DAYS[schedule.day] + " (" + Consts.TIME_SHIFTS[schedule.shift] + ") " +
			Consts.HOURS[schedule.shift][schedule.firstHour].start + "hs a " + Consts.HOURS[schedule.shift][schedule.lastHour].end + "hs")
		.join(" y ");
}

export function getColorForAvg(avg, alpha = 1) {
	if (avg < 60) {
		return `rgba(213, 28, 38, ${alpha})`; // "#D51C26";
	} else if (avg >= 80) {
		return `rgba(25, 177, 53, ${alpha})`; // "#19B135";
	} else {
		return `rgba(244, 210, 36, ${alpha})`; // "#F4D224";
	}
}

export function getOverallScoreSpan(overallScore) {
	return `<span style="border: 1px solid grey; background-color: ${getColorForAvg(overallScore)}">${escapeHtml(overallScore)}</span>`;
}

export function getProfessorLi(professor) {
	let fontSize = professor.kind === "DOCENTE" ? "13px" : "11px";
	if (typeof professor.overallScore === "undefined") {
		// If we do not have surveys we do not show the score nor the link.
		return `<li style="font-size: ${fontSize}">${escapeHtml(professor.name)} (${escapeHtml(professor.role)})</li>`;
	}
	return `<li style="font-size: ${fontSize}">
		${getOverallScoreSpan(professor.overallScore)}
		<a class="no-ajax" href="${escapeHtml(CustomPages.getProfessorSurveyResultsUrl(professor.name))}" target="_blank">${escapeHtml(professor.name)}</a> (${escapeHtml(professor.role)})
	</li>`;
}
