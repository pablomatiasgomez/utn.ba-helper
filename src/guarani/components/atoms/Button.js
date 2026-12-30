import './Button.css';

import {attributes} from '../attributes.js';
import {escapeHtml} from '../../Html.js';
import {Icon} from './Icon.js';

// The basic button. Pass an href and it becomes a link that looks the same.
// Variants: plain (grey), dark (main action), danger (red) and round (just an icon). With data-tip it shows a little text on hover.
export function Button({text = "", icon, variant = "plain", href, ...rest}) {
	let content = `${icon ? Icon(icon) : ""}${text ? `<span>${escapeHtml(text)}</span>` : ""}`;
	let className = `uh-button uh-button-${variant}`;
	if (href) return `<a${attributes({class: `${className} no-ajax`, href, target: "_blank", rel: "noopener", ...rest})}>${content}</a>`;
	return `<button${attributes({type: "button", class: className, ...rest})}>${content}</button>`;
}
