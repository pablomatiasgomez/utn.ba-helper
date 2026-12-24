import './SpreadsheetPreview.css';

import {attributes} from '../attributes.js';
import {escapeHtml} from '../../Html.js';

// A small table that shows how the xlsx is going to look. Rows are {values, background}, and only one column gets the background.
export function SpreadsheetPreview({titles, rows, coloredColumn}) {
	return `
		<table class="uh-spreadsheet">
			<thead><tr>${titles.map(title => `<th scope="col">${escapeHtml(title)}</th>`).join("")}</tr></thead>
			<tbody>${rows.map(({values, background}) => `<tr>${values.map((value, i) => `<td${attributes({style: background && i === coloredColumn ? `background-color: ${background}` : null})}>${escapeHtml(value)}</td>`).join("")}</tr>`).join("")}</tbody>
		</table>
	`;
}
