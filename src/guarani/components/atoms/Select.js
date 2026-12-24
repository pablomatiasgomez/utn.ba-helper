import './Select.css';

import {attributes} from '../attributes.js';
import {escapeHtml} from '../../Html.js';

// A dropdown. Options are {value, text}, and groups are {label, options}.
export function Select({options, value, ...rest}) {
	let getOptionHtml = option => option.options ?
		`<optgroup${attributes({label: option.label})}>${option.options.map(getOptionHtml).join("")}</optgroup>` :
		`<option${attributes({value: option.value, selected: option.value === value, disabled: option.disabled})}>${escapeHtml(option.text)}</option>`;
	return `<select${attributes({class: "uh-select", ...rest})}>${options.map(getOptionHtml).join("")}</select>`;
}
