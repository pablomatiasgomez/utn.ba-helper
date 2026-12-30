import './PlanTable.css';

import {escapeHtml} from '../../Html.js';

// The plan side by side, one column per level. Columns are {title, html}. If it does not fit, it scrolls.
export function PlanTable({columns}) {
	return `<div class="uh-plan-table">
		<table class="plan-tracking">
			<tbody>
				<tr>${columns.map(({title}) => `<th>${escapeHtml(title)}</th>`).join("")}</tr>
				<tr>${columns.map(({html}) => `<td>${html}</td>`).join("")}</tr>
			</tbody>
		</table>
	</div>`;
}
