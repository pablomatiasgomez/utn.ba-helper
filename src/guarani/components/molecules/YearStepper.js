import './YearStepper.css';

import {attributes} from '../attributes.js';
import {Button} from '../atoms/Button.js';
import {escapeHtml} from '../../Html.js';

// Goes from one year to the next one. It only shows the chosen one and its neighbors. Options are {value, text}.
export function YearStepper({options, value}) {
	let index = options.findIndex(option => option.value === value);
	let getArrow = (option, icon) => Button({
		icon,
		variant: "round",
		disabled: !option,
		"data-year": option?.value,
		"data-arrow": icon,
		"aria-label": option ? `Ver ${option.text}` : "No hay más años",
	});
	// The neighbors do the same as the arrows, so they are only for the mouse.
	let getNeighbor = option => option ?
		`<button${attributes({type: "button", class: "neighbor", tabindex: -1, "aria-hidden": "true", "data-year": option.value})}>${escapeHtml(option.text)}</button>` :
		`<span class="neighbor"></span>`;
	return `<div class="uh-year-stepper" role="group" aria-label="Ver el plan en">
		${getArrow(options[index - 1], "previous")}${getNeighbor(options[index - 1])}
		<span class="selected" tabindex="-1" aria-current="true">${escapeHtml(options[index].text)}</span>
		${getNeighbor(options[index + 1])}${getArrow(options[index + 1], "next")}
	</div>`;
}
