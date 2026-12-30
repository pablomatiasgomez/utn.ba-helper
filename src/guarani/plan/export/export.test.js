import {filterCourses, getExportData} from './ExportData.js';
import {getPlanSheet, PAGE} from './PlanSheet.js';
import {createPdf} from './PdfSheet.js';
import {createSpreadsheet, getSpreadsheetRows} from './Spreadsheet.js';

const register = (requirement, courseCode) => ({kind: "REGISTER", requirement, courseCode});
const PLAN = {
	planCode: "K23",
	date: new Date(2026, 11, 24),
	planCourses: [
		{courseCode: "100001", courseName: "Análisis Matemático I", level: 1, elective: false, dependencies: []},
		{courseCode: "100002", courseName: "Física I", level: 1, elective: false, dependencies: []},
		{courseCode: "200001", courseName: "Física II (Integradora)", level: 2, elective: false, dependencies: [register("SIGNED", "100001"), register("PASSED", "100002")]},
		{courseCode: "200002", courseName: "Economía & Legislación", level: 2, elective: false, dependencies: [register("SIGNED", "100002")]},
		{courseCode: "300001", courseName: "Criptografía", level: 3, elective: true, dependencies: []},
		{courseCode: "300002", courseName: "Patrones", level: 3, elective: true, dependencies: []},
		{courseCode: "000001", courseName: "Fuera del plan", level: 0, elective: false, dependencies: []},
	],
	coursesHistory: {
		courses: [
			{courseCode: "100002", isPassed: true, isExpired: true},
			{courseCode: "300001", isInProgress: true},
		],
		finalExams: [{courseCode: "100001", isPassed: true}],
	},
};
const measure = (text, size) => text.length * size * 0.5;
const toText = bytes => Array.from(bytes, byte => String.fromCharCode(byte)).join("");

describe('plan export', () => {
	let data = getExportData(PLAN);

	it('gets the status of each course, without the electives that are not started', () => {
		expect(data.courses.map(course => [course.courseCode, course.status])).toEqual([
			["100001", "PASSED"],
			["100002", "SIGNED"],
			["200001", "BLOCKED"],
			["200002", "CAN_REGISTER"],
			["300001", "IN_PROGRESS"],
		]);
		expect([data.passedCount, data.totalCount]).toEqual([1, 4]);
		expect(filterCourses(data.courses, "pending").map(course => course.courseCode)).toEqual(["100002", "200001", "200002", "300001"]);
	});

	describe('sheet', () => {
		const getBottom = shapes => Math.max(...shapes.filter(shape => shape.type === "rect").map(shape => shape.y + shape.height));

		it('draws one column per level', () => {
			let texts = getPlanSheet(data, {content: "all", isColored: true, measure}).filter(shape => shape.type === "text").map(shape => shape.text);
			expect(texts).toEqual(expect.arrayContaining(["Plan de carrera", "Nivel 1", "Nivel 2", "Nivel 3", "Al 24/12/2026", "1 de 4 materias obligatorias aprobadas"]));
		});

		it('has no fills without color', () => {
			let shapes = getPlanSheet(data, {content: "all", isColored: false, measure});
			expect(shapes.some(shape => shape.fill)).toBe(false);
		});

		it('gets smaller until it fits in the page', () => {
			let courses = Array.from({length: 18}, () => data.courses[2]);
			expect(getBottom(getPlanSheet({...data, courses}, {content: "all", isColored: true, measure}))).toBeLessThan(PAGE.height);
		});

		it('says so when there is nothing left', () => {
			let shapes = getPlanSheet({...data, courses: [data.courses[0]]}, {content: "pending", isColored: true, measure});
			expect(shapes.some(shape => shape.text === "No queda nada pendiente.")).toBe(true);
		});
	});

	describe('with a planner', () => {
		let schedule = {
			endYear: 2028,
			courses: [
				{...PLAN.planCourses[0], isRequired: true, taken: {year: 2025, isVague: true, period: "1C"}, finalExam: {year: 2026, period: "FEB"}},
				{...PLAN.planCourses[1], isRequired: true, taken: {year: 2025, period: "2C"}, planned: {year: 2027, period: "FEB"}},
				{...PLAN.planCourses[2], isRequired: true, planned: {year: 2027, period: "ANNUAL"}, conflict: "Antes te falta algo.", isPriority: true},
				{...PLAN.planCourses[3], isRequired: true},
				{courseCode: "SLOT", courseName: "Electiva de nivel 3", level: 3, elective: true, isPlaceholder: true, isRequired: true, dependencies: []},
			],
		};
		let data = getExportData({...PLAN, schedule});
		let getTexts = options => getPlanSheet(data, {content: "all", isColored: true, measure, ...options}).filter(shape => shape.type === "text").map(shape => shape.text);

		it('says when each course goes', () => {
			let texts = getTexts({});
			expect(texts).toEqual(expect.arrayContaining(["Nivel 1", "F 2026", "F 2027", "A 2027", "sin ubicar", "1 de 5 materias aprobadas · Egreso planificado: 2028"]));
		});

		it('draws one column per year', () => {
			let texts = getTexts({isByYear: true});
			expect(texts.filter(text => /^20\d\d$/.test(text))).toEqual(["2025", "2026", "2027"]);
			expect(texts.filter(text => text === "Final").length).toBe(2);
			expect(texts.join(" ")).toContain("Sin ubicar: Economía & Legislación, Electiva de nivel 3.");
			// What you already did is not pending.
			expect(getTexts({isByYear: true, content: "pending"}).filter(text => /^20\d\d$/.test(text))).toEqual(["2027"]);
		});

		it('adds the period and the notes to the xlsx', () => {
			let {titles, rows} = getSpreadsheetRows(data, "all");
			expect(rows.map(row => row.values[titles.indexOf("Período")])).toEqual(["Feb 2026", "Final Feb 2027", "Anual 2027", "Sin ubicar", "Sin ubicar"]);
			expect(rows[2].values.at(-1)).toBe("Antes te falta algo. Prioritaria.");
			expect(rows[2].status).toBe("CONFLICT");
		});
	});

	it('creates a pdf with valid offsets and escaped text', () => {
		let pdf = toText(createPdf(getPlanSheet(data, {content: "all", isColored: true, measure})));
		expect(pdf.startsWith("%PDF-1.4")).toBe(true);
		expect(pdf).toContain("(\\(Integradora\\)) Tj");
		expect(pdf).toContain("(Física) Tj");
		let xref = parseInt(/startxref\n(\d+)/.exec(pdf)[1]);
		expect(pdf.slice(xref, xref + 4)).toBe("xref");
		let offsets = [...pdf.slice(xref).matchAll(/(\d{10}) 00000 n/g)].map(match => parseInt(match[1]));
		offsets.forEach((offset, i) => expect(pdf.slice(offset).startsWith(`${i + 1} 0 obj`)).toBe(true));
	});

	it('creates an xlsx with one row per course', () => {
		let {rows} = getSpreadsheetRows(data, "all");
		expect(rows[2].values).toEqual(["F2", "200001", "Física II (Integradora)", 2, "Bloqueada", "AM1", "F1", "Falta para cursar: F1."]);
		expect(rows[1].values[7]).toBe("Vencida.");

		// The files are not compressed, so the xml can be read straight from the zip.
		let zip = new TextDecoder().decode(createSpreadsheet(data, {content: "all", isColored: true}));
		expect(zip.startsWith("PK\u0003\u0004")).toBe(true);
		let sheet = new DOMParser().parseFromString(/<worksheet.*<\/worksheet>/.exec(zip)[0], "text/xml");
		expect(sheet.querySelector("parsererror")).toBeNull();
		expect(sheet.querySelectorAll("row").length).toBe(6);
		expect(sheet.querySelector('c[r="C5"]').textContent).toBe("Economía & Legislación");
		expect(sheet.querySelector('c[r="E2"]').getAttribute("s")).toBe("2");
	});
});
