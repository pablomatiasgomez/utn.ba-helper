import './PeriodTag.css';

import {attributes} from '../attributes.js';
import {escapeHtml} from '../../Html.js';

// When something happens. If you can change it, it is a button. If not, just text.
export function PeriodTag({text, isEditable, isConflict, isCurrent, ...rest}) {
	let className = `uh-period${isConflict ? " conflict" : ""}${isCurrent ? " current" : ""}`;
	if (!isEditable) return `<span${attributes({class: className, ...rest})}>${escapeHtml(text)}</span>`;
	return `<button${attributes({type: "button", class: className, ...rest})}>${isConflict ? "⚠ " : ""}${escapeHtml(text)}</button>`;
}
