import {filterCourses, getShortDate, getShortPeriod, owesFinalExam, STATUSES} from './ExportData.js';

// An A4 page lying down, in points.
export const PAGE = {width: 842, height: 595};
const MARGIN = 26;
const INK = "#1c1c1c";
const GREY = "#666666";
const PERIOD_ORDER = ["FEB", "ANNUAL", "1C", "2C"];

// The status icons, drawn in a 16x16 box.
function getIconShapes(icon) {
	let circle = {type: "circle", x: 8, y: 8, radius: 6.5};
	let line = (...points) => ({type: "line", points});
	return {
		tick: [circle, line([5, 8.3], [7.2, 10.5], [11, 6])],
		final: [circle, line([6.5, 11.5], [6.5, 4.5], [10, 4.5]), line([6.5, 8], [9.5, 8])],
		clock: [circle, line([8, 4.3], [8, 8], [10.5, 9.7])],
		circle: [circle],
		blocked: [circle, line([3.5, 3.5], [12.5, 12.5])],
		warning: [line([8, 1.8], [15, 14], [1, 14], [8, 1.8]), line([8, 6.3], [8, 9.8]), line([8, 11.9], [8, 12])],
	}[icon];
}

function drawIcon(icon, x, y, size) {
	let scale = size / 16;
	return getIconShapes(icon).map(shape => shape.type === "circle" ?
		{type: "circle", x: x + shape.x * scale, y: y + shape.y * scale, radius: shape.radius * scale, color: INK, width: 1.5 * scale} :
		{type: "line", points: shape.points.map(([px, py]) => [x + px * scale, y + py * scale]), color: INK, width: 1.5 * scale});
}

// Splits the pieces of text in lines that fit in the width.
function wrap(pieces, width, size, measure) {
	let lines = [[]];
	let x = 0;
	pieces.forEach(piece => {
		let pieceWidth = measure(piece.text, size, piece.isBold);
		if (x > 0 && x + pieceWidth > width) {
			lines.push([]);
			x = 0;
		}
		lines[lines.length - 1].push({...piece, x, width: pieceWidth});
		x += pieceWidth + measure(" ", size, false);
	});
	return lines;
}

const toWords = (text, isBold) => text.split(" ").map(word => ({text: word, isBold}));

// There is no star in the pdf fonts, so it is drawn.
function drawStar(x, y, size) {
	let points = Array.from({length: 11}, (_, i) => {
		let angle = -Math.PI / 2 + i * Math.PI / 5;
		let radius = size / 2 * (i % 2 ? 0.42 : 1);
		return [x + size / 2 + Math.cos(angle) * radius, y + size / 2 + Math.sin(angle) * radius];
	});
	return {type: "line", points, fill: INK, color: INK, width: 0.2};
}

// Draws one card and says how tall it ended up.
function drawCard({course, status: statusName, title, dateText, hasDependencies}, {x, y, width, scale, isColored, measure}) {
	let status = STATUSES[statusName];
	let padding = 5 * scale;
	let innerWidth = width - padding * 2 - 3 * scale;
	let innerX = x + padding + 3 * scale;
	let shapes = [];
	let cursor = y + padding;

	let addLines = (pieces, size) => wrap(pieces, innerWidth, size, measure).forEach(line => {
		cursor += size;
		line.forEach(piece => {
			let color = piece.isStruck ? GREY : INK;
			shapes.push({type: "text", x: innerX + piece.x, y: cursor, text: piece.text, size, isBold: !!piece.isBold, color});
			if (piece.isStruck) shapes.push({type: "line", points: [[innerX + piece.x, cursor - size * 0.3], [innerX + piece.x + piece.width, cursor - size * 0.3]], color, width: 0.6 * scale});
		});
		cursor += size * 0.25;
	});
	let addDependencies = (label, dependencies) => {
		if (!hasDependencies || !dependencies.length) return;
		addLines([{text: label}, ...dependencies.map(({label, isMet}) => ({text: label, isBold: !isMet, isStruck: isMet}))], 6.5 * scale);
	};

	let iconSize = 9 * scale;
	let topSize = 7 * scale;
	let topY = cursor + iconSize * 0.8;
	shapes.push(...drawIcon(status.icon, innerX, cursor, iconSize));
	let labelX = innerX + iconSize + 3 * scale;
	if (course.label) {
		shapes.push({type: "text", x: labelX, y: topY, text: course.label, size: topSize, isBold: false, color: INK});
		labelX += measure(course.label, topSize, false) + 3 * scale;
	}
	if (course.isPriority) shapes.push(drawStar(labelX, cursor + 1.5 * scale, 6 * scale));
	if (dateText) shapes.push({type: "text", x: innerX + innerWidth - measure(dateText, topSize, false), y: topY, text: dateText, size: topSize, isBold: false, color: INK});
	cursor += iconSize + 1.5 * scale;
	addLines(toWords(title, true), 8 * scale);
	addDependencies("Reg.:", course.signedDependencies);
	addDependencies("Aprob.:", course.passedDependencies);

	let height = cursor - y + padding - 1.5 * scale;
	let background = isColored ?
		[
			{type: "rect", x, y, width, height, fill: status.background, stroke: "#c9c9c9"},
			{type: "rect", x, y, width: 3 * scale, height, fill: status.border},
		] :
		[{type: "rect", x, y, width, height, stroke: "#8c8c8c"}];
	return {shapes: [...background, ...shapes], height};
}

const getTitle = course => course.courseName + (course.isElective && course.courseCode ? " (electiva)" : "");

// One column per level, with what each course asks for.
function getLevelColumns(data, courses) {
	let getDateText = course => {
		if (!data.hasSchedule) return "";
		let date = course.planned || (owesFinalExam(course) ? null : course.finalExam || course.taken);
		if (date) return getShortDate(date);
		return course.isPassed ? "" : "sin ubicar";
	};
	return [...new Set(courses.map(course => course.level))].sort((a, b) => a - b).map(level => ({
		title: `Nivel ${level}`,
		cards: courses.filter(course => course.level === level).map(course => ({course, status: course.status, title: getTitle(course), dateText: getDateText(course), hasDependencies: true})),
	}));
}

// One column per year, with what you did and what you planned. Final exams have their own card.
function getYearColumns(courses, content) {
	let cards = courses.flatMap(course => {
		let getCard = (date, status, isFinalExam) => ({course, date, status, title: `${isFinalExam ? "Final " : ""}${getTitle(course)}`, dateText: getShortPeriod(date)});
		return [
			course.taken && content === "all" ? getCard(course.taken, course.isPassed ? "PASSED" : "SIGNED") : null,
			course.finalExam && content === "all" ? getCard(course.finalExam, "PASSED", true) : null,
			course.planned ? getCard(course.planned, course.status, owesFinalExam(course)) : null,
		].filter(card => !!card);
	});
	return [...new Set(cards.map(card => card.date.year))].sort((a, b) => a - b).map(year => ({
		title: String(year),
		cards: cards.filter(card => card.date.year === year).sort((a, b) => PERIOD_ORDER.indexOf(a.date.period) - PERIOD_ORDER.indexOf(b.date.period)),
	}));
}

// Lays out the whole page as a list of simple shapes, so the preview, the png and the pdf all look the same.
// If it does not fit we make it smaller until it does.
export function getPlanSheet(data, {content, isColored, isByYear, measure}) {
	let courses = filterCourses(data.courses, content);
	isByYear = isByYear && data.hasSchedule;
	let columns = isByYear ? getYearColumns(courses, content) : getLevelColumns(data, courses);
	let shapes = [];
	let text = (x, y, value, size, {isBold = false, color = INK, isRight = false} = {}) =>
		shapes.push({type: "text", x: isRight ? x - measure(value, size, isBold) : x, y, text: value, size, isBold, color});

	let right = PAGE.width - MARGIN;
	text(MARGIN, MARGIN + 14, content === "pending" ? "Lo que me falta" : "Plan de carrera", 16, {isBold: true});
	text(MARGIN, MARGIN + 27, `Plan ${data.planCode}`, 9);
	text(right, MARGIN + 14, `${data.passedCount} de ${data.totalCount} materias ${data.hasSchedule ? "" : "obligatorias "}aprobadas${data.endYear ? ` · Egreso planificado: ${data.endYear}` : ""}`, 9, {isRight: true});
	text(right, MARGIN + 27, `Al ${data.date.toLocaleDateString("es-AR")}`, 9, {isRight: true});
	shapes.push({type: "line", points: [[MARGIN, MARGIN + 34], [right, MARGIN + 34]], color: INK, width: 1.2});

	let top = MARGIN + 50;
	let footerY = PAGE.height - MARGIN - 16;
	let bodyBottom = footerY - 12;
	let unplanned = isByYear ? courses.filter(course => !course.isPassed && !course.planned) : [];
	if (unplanned.length) {
		let names = unplanned.map(course => (owesFinalExam(course) ? "final de " : "") + course.courseName).join(", ");
		let lines = wrap([...toWords("Sin ubicar:", true), ...toWords(`${names}.`, false)], right - MARGIN, 8, measure);
		bodyBottom -= lines.length * 10 + 6;
		lines.forEach((line, i) => line.forEach(piece => text(MARGIN + piece.x, bodyBottom + 12 + i * 10, piece.text, 8, {isBold: piece.isBold})));
	}

	let gap = 6;
	let columnWidth = (right - MARGIN - gap * (columns.length - 1)) / Math.max(columns.length, 1);
	let layOut = scale => {
		let results = columns.map(({cards}, i) => {
			let x = MARGIN + i * (columnWidth + gap);
			let y = top + 6;
			let drawn = cards.flatMap(card => {
				let result = drawCard(card, {x, y, width: columnWidth, scale, isColored, measure});
				y += result.height + 4 * scale;
				return result.shapes;
			});
			return {drawn, bottom: y};
		});
		return {shapes: results.flatMap(result => result.drawn), bottom: Math.max(top, ...results.map(result => result.bottom))};
	};
	let scale = 1.25;
	let body = layOut(scale);
	while (body.bottom > bodyBottom && scale > 0.3) {
		scale *= 0.96;
		body = layOut(scale);
	}
	columns.forEach(({title}, i) => text(MARGIN + i * (columnWidth + gap) + (columnWidth - measure(title, 10, true)) / 2, top, title, 10, {isBold: true}));
	shapes.push(...body.shapes);
	if (!courses.length) text(MARGIN, top + 14, "No queda nada pendiente.", 11);

	let x = MARGIN;
	Object.entries(STATUSES).filter(([name]) => name !== "CONFLICT" || data.hasSchedule).forEach(([, status]) => {
		shapes.push(...drawIcon(status.icon, x, footerY - 8, 9));
		text(x + 12, footerY, status.text, 7.5, {color: GREY});
		x += 12 + measure(status.text, 7.5, false) + 12;
	});
	if (data.hasSchedule) text(right, footerY, "A: anual · 1C y 2C: cuatrimestres · F: febrero", 7.5, {color: GREY, isRight: true});
	let notes = [
		isByYear ? "" : "Correlativas para cursar: las tachadas ya están cumplidas.",
		data.hasSchedule ? "" : "No se incluyen las electivas sin empezar.",
	].filter(note => !!note).join(" ");
	if (notes) text(MARGIN, footerY + 14, notes, 7.5, {color: GREY});
	if (courses.some(course => course.isPriority)) {
		let starX = notes ? MARGIN + measure(notes, 7.5, false) + 12 : MARGIN;
		shapes.push(drawStar(starX, footerY + 8, 6.5));
		text(starX + 9, footerY + 14, "Si se desaprueba, el egreso se atrasa un año.", 7.5, {color: GREY});
	}
	text(right, footerY + 14, "Orientativo. Hecho con UTN.BA Helper.", 7.5, {color: GREY, isRight: true});
	return shapes;
}
