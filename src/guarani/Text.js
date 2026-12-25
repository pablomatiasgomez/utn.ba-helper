// Puts a list in words, like a, b y c.
export function joinNames(names, last = "y") {
	return names.length > 1 ? `${names.slice(0, -1).join(", ")} ${last} ${names.at(-1)}` : names.join("");
}

// A number with its word, like 1 materia or 2 materias.
export function count(number, singular, plural) {
	return `${number} ${number === 1 ? singular : plural}`;
}
