import {attributes} from '../attributes.js';

const PATHS = {
	sync: "M2.5 7A5.6 5.6 0 0 1 12.6 4.7L14 6M14 2.5V6h-3.5M13.5 9A5.6 5.6 0 0 1 3.4 11.3L2 10M2 13.5V10h3.5",
	export: "M7 3H3.5A1.5 1.5 0 0 0 2 4.5v8A1.5 1.5 0 0 0 3.5 14h8a1.5 1.5 0 0 0 1.5-1.5V9M10 2h4v4M14 2 7.5 8.5",
	download: "M8 2v11.5M3.5 9 8 13.5 12.5 9",
	close: "M2.5 2.5l11 11M13.5 2.5l-11 11",
	previous: "M10 3 5 8l5 5",
	next: "M6 3l5 5-5 5",
	trash: "M3.6 6.8l.6 6.4a1.2 1.2 0 0 0 1.2 1.1h5.2a1.2 1.2 0 0 0 1.2-1.1l.6-6.4zM6.4 9.2v2.8M9.6 9.2v2.8M2.4 5l10.4-3M6 3.9l-.3-1.1a.8.8 0 0 1 .5-1l1.9-.5a.8.8 0 0 1 1 .5l.3 1.1",
};

// A little line drawing. It is just decoration, so screen readers skip it.
export function Icon(name) {
	return `<svg${attributes({
		class: "uh-icon", width: 16, height: 16, viewBox: "0 0 16 16", fill: "none", stroke: "currentColor",
		"stroke-width": 1.6, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true",
	})}><path d="${PATHS[name]}"/></svg>`;
}
