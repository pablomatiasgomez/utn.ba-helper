import {escapeHtml} from '../../Html.js';
import {filterCourses, getLongDate, owesFinalExam, STATUSES} from './ExportData.js';
import {createZip} from './Zip.js';

const joinLabels = dependencies => dependencies.map(dependency => dependency.label).join(", ");

function getPeriod(course) {
	let isFinalExam = owesFinalExam(course);
	let date = course.planned || (isFinalExam ? null : course.finalExam || course.taken);
	if (date) return (isFinalExam ? "Final " : "") + getLongDate(date);
	if (course.isPassed) return "";
	return isFinalExam ? "Final sin ubicar" : "Sin ubicar";
}

function getNotes(course) {
	let missing = [...course.signedDependencies, ...course.passedDependencies].filter(dependency => !dependency.isMet);
	return [
		course.conflict,
		course.isPriority ? "Prioritaria." : "",
		course.isElective && course.courseCode ? "Electiva." : "",
		course.isExpired ? "Vencida." : "",
		course.status === "BLOCKED" && missing.length ? `Falta para cursar: ${joinLabels(missing)}.` : "",
	].filter(note => !!note).join(" ");
}

const COLUMNS = [
	{title: "Sigla", width: 10, getValue: course => course.label === course.courseCode ? "" : course.label},
	{title: "Código", width: 10, getValue: course => course.courseCode},
	{title: "Materia", width: 46, getValue: course => course.courseName},
	{title: "Nivel", width: 8, getValue: course => course.level},
	{title: "Estado", width: 16, getValue: course => STATUSES[course.status].text},
	{title: "Período", width: 18, needsSchedule: true, getValue: getPeriod},
	{title: "Regularizadas", width: 30, getValue: course => joinLabels(course.signedDependencies)},
	{title: "Aprobadas", width: 30, getValue: course => joinLabels(course.passedDependencies)},
	{title: "Observaciones", width: 60, getValue: getNotes},
];
const getColumns = data => COLUMNS.filter(column => !column.needsSchedule || data.hasSchedule);

// The plan as rows, one per course. The titles are apart, and only the status column gets a color.
export function getSpreadsheetRows(data, content) {
	let columns = getColumns(data);
	return {
		titles: columns.map(column => column.title),
		statusColumn: columns.findIndex(column => column.title === "Estado"),
		rows: filterCourses(data.courses, content).map(course => ({status: course.status, values: columns.map(column => column.getValue(course))})),
	};
}

// Writes the xlsx by hand, it is a few small xml files. That way we do not add a library just for this.
export function createSpreadsheet(data, {content, isColored}) {
	const XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`;
	const MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
	const OFFICE = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
	const PACKAGE = "http://schemas.openxmlformats.org/package/2006";
	let {titles, rows, statusColumn} = getSpreadsheetRows(data, content);
	let statuses = Object.keys(STATUSES);

	// Style 0 is the normal one, 1 is for the titles, and then there is one per status.
	let getCell = (value, column, row, style) => {
		let ref = `${String.fromCharCode(65 + column)}${row}`;
		if (typeof value === "number") return `<c r="${ref}" s="${style}"><v>${value}</v></c>`;
		return `<c r="${ref}" s="${style}" t="inlineStr"><is><t>${escapeHtml(value)}</t></is></c>`;
	};
	let getRow = (values, row, getStyle) => `<row r="${row}">${values.map((value, column) => getCell(value, column, row, getStyle(column))).join("")}</row>`;
	let lastCell = `${String.fromCharCode(64 + titles.length)}${rows.length + 1}`;
	let sheet = `${XML}<worksheet xmlns="${MAIN}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` +
		`<cols>${getColumns(data).map((column, i) => `<col min="${i + 1}" max="${i + 1}" width="${column.width}" customWidth="1"/>`).join("")}</cols>` +
		`<sheetData>${getRow(titles, 1, () => 1)}${rows.map((row, i) => getRow(row.values, i + 2, column => isColored && column === statusColumn ? 2 + statuses.indexOf(row.status) : 0)).join("")}</sheetData>` +
		`<autoFilter ref="A1:${lastCell}"/></worksheet>`;
	let fill = color => `<fill><patternFill patternType="solid"><fgColor rgb="FF${color.slice(1).toUpperCase()}"/><bgColor indexed="64"/></patternFill></fill>`;
	let format = (font, fill) => `<xf numFmtId="0" fontId="${font}" fillId="${fill}" borderId="0" xfId="0" applyFont="1" applyFill="1"/>`;
	let styles = `${XML}<styleSheet xmlns="${MAIN}">` +
		`<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>` +
		`<fills count="${3 + statuses.length}"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${fill("#e4e4e4")}${statuses.map(status => fill(STATUSES[status].background)).join("")}</fills>` +
		`<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>` +
		`<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
		`<cellXfs count="${2 + statuses.length}">${format(0, 0)}${format(1, 2)}${statuses.map((status, i) => format(0, 3 + i)).join("")}</cellXfs></styleSheet>`;

	return createZip({
		"[Content_Types].xml": `${XML}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
		"_rels/.rels": `${XML}<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${OFFICE}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
		"xl/workbook.xml": `${XML}<workbook xmlns="${MAIN}" xmlns:r="${OFFICE}"><sheets><sheet name="Plan" sheetId="1" r:id="rId1"/></sheets></workbook>`,
		"xl/_rels/workbook.xml.rels": `${XML}<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${OFFICE}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${OFFICE}/styles" Target="styles.xml"/></Relationships>`,
		"xl/worksheets/sheet1.xml": sheet,
		"xl/styles.xml": styles,
	});
}
