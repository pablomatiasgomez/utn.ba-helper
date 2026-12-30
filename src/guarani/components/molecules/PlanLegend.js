import './PlanLegend.css';

import {escapeHtml} from '../../Html.js';

// What each color means. It changes a bit depending on what you are looking at.
export function PlanLegend({year, isByYear, isPast, priorities}) {
	let isToday = isByYear && !year;
	let blocked = "Bloqueada";
	if (isToday) blocked = "Bloqueada: hoy te faltan correlativas";
	else if (isByYear) blocked = `Bloqueada: en ${year} te faltan correlativas`;
	let enabled = "Puede cursar";
	if (isToday) enabled = "Puede cursar: hoy ya cumplís las correlativas";
	else if (isByYear) enabled = `Puede cursar en ${year}`;
	let items = [
		["#55bb55", "Aprobada"],
		["#ffcc00", "Falta el final"],
		["#ff8c42", year ? `Se cursa en ${year}` : "Cursando"],
		["#5555bb", enabled],
		["#7e7e7e", blocked],
		["#b3211c", "Conflicto"],
	].map(([color, text]) => `<li><i style="background-color:${color}"></i>${escapeHtml(text)}</li>`);
	let {pendingCount, endYear} = priorities;
	let star = pendingCount ?
		`★ Prioritarias: aparecen cuando todas las materias tienen período (${pendingCount === 1 ? "falta 1" : `faltan ${pendingCount}`})` :
		`★ Prioritaria para mantener el egreso en ${endYear}: si la desaprobás, se atrasa`;
	return `<ul class="uh-legend">${items.join("")}${isPast ? "" : `<li>${escapeHtml(star)}</li>`}</ul>`;
}
