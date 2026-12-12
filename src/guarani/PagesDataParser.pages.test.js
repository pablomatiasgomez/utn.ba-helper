import {jest} from '@jest/globals';
import {PagesDataParser} from './PagesDataParser.js';
import {LoggedOutError} from './Errors.js';

import fs from "node:fs";
import path from "node:path";

const __dirname = import.meta.dirname;

/**
 * Tests the parsing of Guaraní pages, using responses captured from Guaraní (trimmed and anonymized).
 * Some synthetic data was added, cloned from the real markup, for cases the capture did not have. See each test.
 */
const fixture = name => JSON.parse(fs.readFileSync(path.resolve(__dirname, './__fixtures__/guarani-responses/', name), 'utf8'));
const RESPONSES = {
	"/autogestion/grado/plan_estudio": fixture("plan_estudio.json"),
	"/autogestion/grado/historia_academica/": fixture("historia_academica.json"),
	"/autogestion/grado/calendario": fixture("calendario.json"),
	"/autogestion/grado/inicio_alumno": fixture("inicio_alumno.json"),
};
const CORRELATIVAS = fixture("correlativas.json");
const CORRELATIVAS_URL = "https://guarani.frba.utn.edu.ar/autogestion/grado/plan_estudio/correlativas";

const okResponse = body => ({ok: true, status: 200, text: async () => JSON.stringify(body)});
const fakeGuarani = async (url, opts) => {
	if (url === CORRELATIVAS_URL) {
		if (!CORRELATIVAS[opts.body]) throw new Error(`No correlativas fixture for ${opts.body}`);
		return okResponse(CORRELATIVAS[opts.body]);
	}
	let response = RESPONSES[url.split("?")[0]];
	if (!response) throw new Error(`No fixture for ${url}`);
	return okResponse(response);
};

// Dates are created in the local timezone, so we compare them as YYYY-MM-DD to avoid depending on the timezone.
const formatDate = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const withFormattedDates = entries => entries.map(entry => ({...entry, date: formatDate(entry.date)}));

describe('PagesDataParser with Guaraní pages', () => {
	let pagesDataParser;

	beforeEach(() => {
		global.fetch = jest.fn(fakeGuarani);
		pagesDataParser = new PagesDataParser({logHTML: jest.fn()});
	});

	describe('getStudentPlanCode', () => {
		it('parses the plan code', async () => {
			await expect(pagesDataParser.getStudentPlanCode()).resolves.toBe("K08");
		});
	});

	describe('getStudentPlanCourses', () => {
		let courses;
		const course = courseCode => courses.find(c => c.courseCode === courseCode);

		beforeEach(async () => {
			courses = await pagesDataParser.getStudentPlanCourses();
		});

		it('parses every course of the plan', () => {
			expect(courses).toMatchSnapshot();
		});

		it('uses the level of the parent module for nested modules, and skips the "Cuarto Analista" module', () => {
			expect(course("082020")).toMatchObject({planCode: "K08", level: 1, courseName: "Matemática Discreta", elective: false});
			expect(course("951602")).toMatchObject({level: 2, courseName: "Inglés Técnico Nivel I", elective: false});
			expect(course("082098")).toBeUndefined();
			expect([...new Set(courses.map(c => c.level))]).toEqual([1, 2, 3, 4, 5]);
		});

		it('marks the courses of the "Materia Genérica" modules as electives', () => {
			expect(course("082117")).toMatchObject({level: 3, elective: true});
			expect(course("959881")).toMatchObject({level: 4, elective: true});
			expect(course("082089")).toMatchObject({level: 5, elective: true});
			expect(course("082028")).toMatchObject({level: 3, elective: false});
		});

		it('parses the dependencies of each course', () => {
			expect(course("950703").dependencies).toEqual([
				{kind: "TAKE_FINAL_EXAM", requirement: "SIGNED", courseCode: "950703"},
				{kind: "REGISTER", requirement: "SIGNED", courseCode: "950702"},
				{kind: "REGISTER", requirement: "SIGNED", courseCode: "950701"},
				{kind: "TAKE_FINAL_EXAM", requirement: "PASSED", courseCode: "950701"},
				{kind: "TAKE_FINAL_EXAM", requirement: "PASSED", courseCode: "950702"},
			]);
		});

		it('only adds its own dependency for courses without the correlativas button', () => {
			expect(course("950702").dependencies).toEqual([{kind: "TAKE_FINAL_EXAM", requirement: "SIGNED", courseCode: "950702"}]);
		});

		it('only adds its own dependency when there are no correlativas defined (synthetic response)', () => {
			expect(course("082028").dependencies).toEqual([{kind: "TAKE_FINAL_EXAM", requirement: "SIGNED", courseCode: "082028"}]);
		});

		it('handles simultaneous requirements, and ignores "Módulo:" rows and other options (synthetic response)', () => {
			let dependencies = course("959879").dependencies;
			expect(dependencies).toContainEqual({kind: "REGISTER", requirement: "SIGNED", courseCode: "082027"}); // Regularizada o Cur. Simultánea
			expect(dependencies).toContainEqual({kind: "REGISTER", requirement: "SIGNED", courseCode: "082029"}); // Cursada Simultánea
			// "Opción 2" repeats the same dependencies of "Opción 1", so they would be duplicated if it was not ignored.
			let keys = dependencies.map(d => `${d.kind}-${d.requirement}-${d.courseCode}`);
			expect(keys.length).toBe(new Set(keys).size);
		});

		it('requests the correlativas one by one, only for the courses with the button', () => {
			let correlativasCalls = fetch.mock.calls.filter(([url]) => url === CORRELATIVAS_URL);
			expect(correlativasCalls.map(([, opts]) => opts.body)).toEqual([
				"elemento=2623&elemento_padre=4514",
				"elemento=94&elemento_padre=4515",
				"elemento=5490&elemento_padre=5523",
				"elemento=6188&elemento_padre=5523",
				"elemento=6190&elemento_padre=5546",
				"elemento=142&elemento_padre=5525",
			]);
			expect(correlativasCalls[0][1]).toMatchObject({
				method: "POST",
				headers: {"X-Requested-With": "XMLHttpRequest", "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8"},
			});
		});
	});

	describe('getCoursesHistory', () => {
		let history;
		const entries = (list, courseCode) => withFormattedDates(history[list].filter(e => e.courseCode === courseCode));

		beforeEach(async () => {
			history = await pagesDataParser.getCoursesHistory();
		});

		it('parses every entry of the history', () => {
			expect({
				courses: withFormattedDates(history.courses),
				finalExams: withFormattedDates(history.finalExams),
			}).toMatchSnapshot();
		});

		it('parses regularidades as courses, and exams and promociones as final exams', () => {
			expect(entries("courses", "082039")).toEqual([
				{courseCode: "082039", isPassed: true, isInProgress: false, isAbsent: false, isExpired: false, grade: 9, weightedGrade: 9, date: "2021-07-16"},
			]);
			expect(entries("finalExams", "082039")).toEqual([
				{courseCode: "082039", isPassed: true, isInProgress: false, isAbsent: false, isExpired: false, grade: 9, weightedGrade: 9, date: "2021-07-16"},
			]);
		});

		it('parses failed and absent entries', () => {
			expect(entries("finalExams", "082024").some(e => !e.isPassed && !e.isAbsent && e.grade !== null)).toBe(true);
			expect(entries("courses", "950606").some(e => e.isAbsent && !e.isPassed && e.grade === null)).toBe(true);
		});

		it('parses en curso, equivalencias, expired regularidades and rows without libro/folio (synthetic course)', () => {
			expect(entries("courses", "999999")).toEqual([
				{courseCode: "999999", isPassed: false, isInProgress: true, isAbsent: false, isExpired: false, grade: null, weightedGrade: null, date: "2026-03-25"},
				{courseCode: "999999", isPassed: true, isInProgress: false, isAbsent: false, isExpired: true, grade: null, weightedGrade: null, date: "2019-11-28"},
				{courseCode: "999999", isPassed: true, isInProgress: false, isAbsent: false, isExpired: true, grade: null, weightedGrade: null, date: "2024-08-01"},
				{courseCode: "999999", isPassed: true, isInProgress: false, isAbsent: false, isExpired: false, grade: null, weightedGrade: null, date: "2024-08-01"},
				{courseCode: "999999", isPassed: false, isInProgress: false, isAbsent: true, isExpired: false, grade: null, weightedGrade: null, date: "2025-07-11"},
			]);
			expect(entries("finalExams", "999999")).toEqual([
				{courseCode: "999999", isPassed: true, isInProgress: false, isAbsent: false, isExpired: false, grade: 6, weightedGrade: 6, date: "2025-03-07"},
				// Before ciclo lectivo 2017, so the grade is weighted (Ordenanza 1549)
				{courseCode: "999999", isPassed: true, isInProgress: false, isAbsent: false, isExpired: false, grade: 4, weightedGrade: 6, date: "2016-02-20"},
			]);
		});
	});

	describe('getClassSchedules', () => {
		it('returns no class schedules when the agenda is empty', async () => {
			await expect(pagesDataParser.getClassSchedules()).resolves.toEqual([]);
		});

		it('maps the classes of the agenda (synthetic agenda, from the captured empty one)', async () => {
			let calendario = JSON.parse(JSON.stringify(RESPONSES["/autogestion/grado/calendario"]));
			calendario.cont = calendario.cont.replace('"comisiones":[]', `"comisiones":${JSON.stringify({
				"101": {periodo_nombre: "Grado Anual 2026", ubicacion_nombre: "Sede Medrano", comision_nombre: "k1021", actividad_codigo: "082021", horas_catedra: [{dia_semana: "Lunes", hora_catedra_inicio: "15", hora_catedra_fin: "19"}]},
				"102": {periodo_nombre: "Grado Primer Cuatrimestre 2026", ubicacion_nombre: "Sede Campus", comision_nombre: "k1022", actividad_codigo: "082022", horas_catedra: []},
				"103": {periodo_nombre: "Grado Primer Cuatrimestre 2026", ubicacion_nombre: "Sede Campus", comision_nombre: "k1099", actividad_codigo: "082099", horas_catedra: []},
			})}`).replace('"cursadas":[]', '"cursadas":["101","102"]');
			fetch.mockResolvedValue(okResponse(calendario));

			// Only the "cursadas" (the classes the student is taking) are returned, not every "comision" of the agenda.
			await expect(pagesDataParser.getClassSchedules()).resolves.toEqual([
				{year: 2026, quarter: "A", classCode: "K1021", courseCode: "082021", branch: "MEDRANO", schedules: [{day: "MONDAY", shift: "NIGHT", firstHour: 0, lastHour: 4}]},
				{year: 2026, quarter: "1C", classCode: "K1022", courseCode: "082022", branch: "CAMPUS", schedules: []},
			]);
		});

		it('throws other errors', async () => {
			fetch.mockResolvedValue(okResponse({cod: "-2", cont: {url: "/autogestion/grado/acceso/login"}}));
			await expect(pagesDataParser.getClassSchedules()).rejects.toThrow(LoggedOutError);
		});

		it('returns no class schedules when redirected to home (e.g. during inscriptions)', async () => {
			fetch.mockResolvedValue(okResponse({cod: "-2", cont: {url: "/autogestion/grado/inicio_alumno"}}));
			await expect(pagesDataParser.getClassSchedules()).resolves.toEqual([]);
		});
	});

	describe('getProfessorClassesFromSurveys', () => {
		it('returns no classes when there are no pending surveys', async () => {
			await expect(pagesDataParser.getProfessorClassesFromSurveys()).resolves.toEqual([]);
			expect(fetch).toHaveBeenCalledTimes(1);
		});
	});
});

describe('PagesDataParser.mapClassDataToClassSchedule', () => {
	// Made up classData, following the shape documented in the parser, as the captured agenda was empty.
	const classData = overrides => ({
		periodo_nombre: "Grado Primer Cuatrimestre 2026",
		ubicacion_nombre: "Sede Campus",
		comision_nombre: "k1021",
		actividad_codigo: "082021",
		actividad_nombre: "Algoritmos y Estructuras de Datos",
		horas_catedra: [
			{dia_semana: "Lunes", hora_catedra_inicio: "15", hora_catedra_fin: "19"},
			{dia_semana: "Jueves", hora_catedra_inicio: "2", hora_catedra_fin: "5"},
		],
		...overrides,
	});
	let pagesDataParser = new PagesDataParser();

	it('maps the class data', () => {
		expect(pagesDataParser.mapClassDataToClassSchedule(classData())).toEqual({
			year: 2026,
			quarter: "1C",
			classCode: "K1021",
			courseCode: "082021",
			branch: "CAMPUS",
			schedules: [
				{day: "MONDAY", shift: "NIGHT", firstHour: 0, lastHour: 4},
				{day: "THURSDAY", shift: "MORNING", firstHour: 1, lastHour: 4},
			],
		});
	});

	it.each([
		["Grado Anual 2025", {year: 2025, quarter: "A"}],
		["Grado Segundo Cuatrimestre 2025", {year: 2025, quarter: "2C"}],
		["Grado ASS 2022", {year: 2022, quarter: "A"}],
		["Grado SyS 2024", {year: 2024, quarter: "A"}],
		["Escuela de Verano 2023 - CL2022", {year: 2022, quarter: "VERANO"}],
	])('parses the period "%s"', (periodo_nombre, expected) => {
		expect(pagesDataParser.mapClassDataToClassSchedule(classData({periodo_nombre}))).toMatchObject(expected);
	});

	it.each([
		["Sede Medrano", "MEDRANO"],
		["Medrano / Campus", "MEDRANO_CAMPUS"],
		["Virtual", "AULA_VIRTUAL"],
		["Escuela Técnica - Piñero", "PIÑERO"],
	])('parses the branch "%s"', (ubicacion_nombre, branch) => {
		expect(pagesDataParser.mapClassDataToClassSchedule(classData({ubicacion_nombre})).branch).toBe(branch);
	});

	it('removes the tutoría suffix from the class code', () => {
		expect(pagesDataParser.mapClassDataToClassSchedule(classData({comision_nombre: "z2498 - TUTORÍA"})).classCode).toBe("Z2498");
	});

	it.each([
		["period", {periodo_nombre: "Grado Tercer Cuatrimestre 2026"}],
		["summer period", {periodo_nombre: "Escuela de Verano 2023"}],
		["branch", {ubicacion_nombre: "Sede Desconocida"}],
		["day", {horas_catedra: [{dia_semana: "Domingo", hora_catedra_inicio: "1", hora_catedra_fin: "2"}]}],
	])('throws with the class data when the %s cannot be parsed', (_, overrides) => {
		expect(() => pagesDataParser.mapClassDataToClassSchedule(classData(overrides))).toThrow(/^Couldn't parse classData: \{/);
	});
});
