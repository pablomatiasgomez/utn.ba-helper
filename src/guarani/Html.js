const HTML_ESCAPES = {"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"};

/**
 * Escapes a value so it can be safely interpolated into HTML text or a quoted attribute.
 * Must be used for any value that does not come from the extension itself (our API, Guaraní, kolla, the URL, etc.),
 * as the generated HTML is inserted in the page and any injected handler (e.g. onerror) would run in the page context.
 */
export function escapeHtml(value) {
	return String(value).replace(/[&<>"']/g, char => HTML_ESCAPES[char]);
}
