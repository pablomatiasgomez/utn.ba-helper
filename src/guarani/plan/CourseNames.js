// Makes names comparable: no accents, no caps, no punctuation and nothing between parentheses.
export function normalizeCourseName(name) {
	return name
		.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
		.toLowerCase()
		.replace(/\(.*?\)/g, " ")
		.replace(/[^a-z0-9]+/g, " ")
		.trim();
}
