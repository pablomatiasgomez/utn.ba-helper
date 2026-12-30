import './YearColumn.css';

import {attributes} from '../attributes.js';
import {ANNUAL, FEBRUARY, FIRST, SECOND, fromCalendarYear, serializeMoment} from '../../plan/Moment.js';

export const COLUMN_WIDTH = 220;
export const COLUMN_GAP = 8;
const PERIODS = [[FEBRUARY, "Febrero"], [ANNUAL, "Anual"], [FIRST, "1C"], [SECOND, "2C"]];

// One year of the board. The places to drop a course are there from the start, but only show up while dragging.
// If it is selectable, its title is a button to see what you could take that year.
export function YearColumn({year, isCurrent, isEmpty, isSelectable, isSelected}) {
	let title = isSelectable ?
		`<button${attributes({type: "button", "data-year": year, "aria-pressed": String(!!isSelected), title: isSelected ? "Volver a hoy" : `Ver qué podés cursar en ${year}`})}>${year}</button>` :
		year;
	return `<section${attributes({class: `uh-year-column${isEmpty ? " empty" : ""}`, "data-calendar-year": year, hidden: isEmpty})}>
		<div class="year">${title}${isCurrent ? "<small>en curso</small>" : ""}</div>
		<div class="courses"></div>
		<div class="drop-zones" aria-hidden="true">${PERIODS.map(([period, text]) => {
			let moment = fromCalendarYear(year, period);
			return `<div class="drop-zone" data-moment="${serializeMoment(moment)}"><span>${text}<small></small></span></div>`;
		}).join("")}</div>
	</section>`;
}
