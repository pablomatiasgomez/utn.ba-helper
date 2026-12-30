import {escapeHtml} from '../Html.js';

// Turns an object into html attributes. Skips the empty ones, and true just writes the name.
export function attributes(values = {}) {
	return Object.entries(values)
		.filter(([, value]) => value !== undefined && value !== null && value !== false)
		.map(([name, value]) => value === true ? ` ${name}` : ` ${name}="${escapeHtml(value)}"`)
		.join("");
}
