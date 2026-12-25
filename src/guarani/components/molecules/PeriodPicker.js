import './PeriodPicker.css';

import {attributes} from '../attributes.js';
import {Button} from '../atoms/Button.js';
import {Select} from '../atoms/Select.js';
import {ANNUAL, FEBRUARY, isSameMoment, serializeMoment} from '../../plan/Moment.js';
import {escapeHtml} from '../../Html.js';

const PERIOD_NAMES = {[ANNUAL]: "Anual", [FEBRUARY]: "Febrero"};

const SUMMER_SCHOOL_CONDITIONS = `
	<details>
		<summary>Condiciones para cursar en febrero</summary>
		<ul>
			<li>Haberte preinscripto en término.</li>
			<li>Dos instancias de parciales distintos con nota de 2 a 5, o una aprobada y la otra de 2 a 5. También sirve haber desaprobado cuatro finales.</li>
			<li>No haber quedado libre por faltas.</li>
			<li>En las Físicas, laboratorios aprobados.</li>
			<li>Una sola materia. Perdés la cursada del año y, si abandonás, no podés cursarla el siguiente.</li>
		</ul>
	</details>`;

// The menu to choose when to take a course or its final exam.
// Options are {moment, isMissing} for the chosen year. If the course can only be annual, choosing the year is enough.
export function PeriodPicker({name, question, conflict, years, year, options, planned, canRemove, isSummerSchool}) {
	let isOnlyAnnual = options.length === 1 && options[0].moment.period === ANNUAL;
	let isYearChosen = !isOnlyAnnual || options.some(({moment}) => isSameMoment(moment, planned));
	let yearOptions = years.map(option => ({value: String(option), text: String(option)}));
	if (!isYearChosen) yearOptions.unshift({value: "", text: "Elegir año"});
	let buttons = isOnlyAnnual ? "" : `<div class="periods" role="group" aria-label="Período">${options.map(({moment, isMissing}) => `<button${attributes({
		type: "button",
		class: isMissing ? "missing" : null,
		"data-moment": serializeMoment(moment),
		"aria-pressed": String(isSameMoment(moment, planned)),
		"aria-describedby": isMissing ? "uh-missing-note" : null,
	})}>${PERIOD_NAMES[moment.period] || moment.period}</button>`).join("")}</div>`;
	return `<div class="uh-period-picker">
		<h4>${escapeHtml(name)}</h4>
		<p>${escapeHtml(question)}</p>
		${conflict ? `<p class="conflict">${escapeHtml(conflict)}</p>` : ""}
		${Select({options: yearOptions, value: isYearChosen ? String(year) : "", "aria-label": "Año", "data-only-annual": isOnlyAnnual})}
		${buttons}
		${!isOnlyAnnual && options.some(option => option.isMissing) ? `<p id="uh-missing-note">En rojo, faltan correlativas.</p>` : ""}
		${isSummerSchool ? SUMMER_SCHOOL_CONDITIONS : ""}
		${canRemove ? Button({text: "Quitar de planificación", icon: "trash", class: "uh-button uh-button-plain remove", "data-action": "remove"}) : ""}
	</div>`;
}
