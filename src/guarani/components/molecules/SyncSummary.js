import './SyncSummary.css';

import {Button} from '../atoms/Button.js';
import {escapeHtml} from '../../Html.js';

const getList = items => `<ul>${items.map(item => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`;

// What changed after syncing, and what needs your attention now.
export function SyncSummary({news, conflicts, lastSyncText}) {
	return `<div class="uh-sync-summary">
		<h4>Historia académica sincronizada</h4>
		${news.length ? getList(news) : `<p>No hay novedades${lastSyncText ? ` desde el ${escapeHtml(lastSyncText)}` : ""}.</p>`}
		${conflicts.length ? `<b>Conflictos</b>${getList(conflicts)}` : ""}
		${Button({text: "Ver el plan", variant: "dark", "data-action": "close"})}
	</div>`;
}
