import './SegmentedControl.css';

import {attributes} from '../attributes.js';
import {escapeHtml} from '../../Html.js';

// A few buttons stuck together where only one is on. Options are {value, text}.
export function SegmentedControl({name, label, options, value}) {
	let buttons = options.map(option => `<button${attributes({
		type: "button", "data-segment": name, "data-value": option.value, "aria-pressed": String(option.value === value),
	})}>${escapeHtml(option.text)}</button>`);
	return `<div${attributes({class: "uh-segmented", role: "group", "aria-label": label})}>${buttons.join("")}</div>`;
}
