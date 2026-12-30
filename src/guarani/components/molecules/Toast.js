import './Toast.css';

import {escapeHtml} from '../../Html.js';

// The message that pops up at the bottom after a change, with a way to undo it.
export function Toast({text, canUndo}) {
	return `${escapeHtml(text)}${canUndo ? ` <button type="button" data-action="undo">Deshacer</button>` : ""}`;
}
