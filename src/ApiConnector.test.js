import {jest} from '@jest/globals';
import {ApiConnector} from './ApiConnector.js';

const BASE_API_URL = "https://www.pablomatiasgomez.com.ar/utnba-helper/v2";

describe('ApiConnector', () => {
	let apiConnector = new ApiConnector();

	beforeEach(() => {
		chrome.runtime.sendMessage = jest.fn().mockResolvedValue({ok: true});
	});

	let lastRequest = () => chrome.runtime.sendMessage.mock.lastCall[0];

	it('sends GETs with the client header', async () => {
		await expect(apiConnector.searchProfessors("perez")).resolves.toEqual({ok: true});
		expect(lastRequest()).toEqual({
			url: `${BASE_API_URL}/professors?q=perez`,
			method: "GET",
			headers: {"X-Client": "CHROME@1.2.3"},
		});
	});

	it('sends POSTs as json with the client header', async () => {
		await apiConnector.postCourses([{courseCode: "082041"}]);
		expect(lastRequest()).toEqual({
			url: `${BASE_API_URL}/courses`,
			method: "POST",
			headers: {"X-Client": "CHROME@1.2.3", "Content-type": "application/json; charset=utf-8"},
			body: JSON.stringify([{courseCode: "082041"}]),
		});
	});

	it('encodes query params', async () => {
		await apiConnector.searchCourses("análisis & co");
		expect(lastRequest().url).toBe(`${BASE_API_URL}/courses?q=an%C3%A1lisis%20%26%20co`);

		await apiConnector.getProfessorSurveysAggregate("PEREZ, JUAN");
		expect(lastRequest().url).toBe(`${BASE_API_URL}/aggregated-professor-surveys?professorName=PEREZ%2C%20JUAN`);

		await apiConnector.getPlanCourses("O95A");
		expect(lastRequest().url).toBe(`${BASE_API_URL}/courses?planCode=O95A`);
	});

	it('requests class schedules by course or by professor', async () => {
		await apiConnector.getClassesForCourse("082041", 0, 15);
		expect(lastRequest().url).toBe(`${BASE_API_URL}/class-schedules?offset=0&limit=15&courseCode=082041`);

		await apiConnector.getClassesForProfessor("PEREZ, JUAN", 20, 20);
		expect(lastRequest().url).toBe(`${BASE_API_URL}/class-schedules?offset=20&limit=20&professorName=PEREZ%2C%20JUAN`);
	});

	it('posts logs and user stats with the expected payloads', async () => {
		await apiConnector.logMessage("main", true, "Some error");
		expect(lastRequest().url).toBe(`${BASE_API_URL}/log`);
		expect(JSON.parse(lastRequest().body)).toEqual({method: "main", error: true, message: "Some error"});

		await apiConnector.logUserStat(-123, 50, 40, 7.5, 6.5, 20, 3);
		expect(lastRequest().url).toBe(`${BASE_API_URL}/user-stats`);
		expect(JSON.parse(lastRequest().body)).toEqual({
			hashedStudentId: -123,
			pesoAcademico: 50,
			pesoAcademicoCL2027: 40,
			passingGradesAverage: 7.5,
			allGradesAverage: 6.5,
			passingGradesCount: 20,
			failingGradesCount: 3,
		});
	});

	it.each([
		["postClassSchedules", "/class-schedules"],
		["postProfessorSurveys", "/professor-surveys"],
		["getPreviousProfessors", "/previous-professors"],
	])('%s posts the given data to %s', async (method, path) => {
		await apiConnector[method]([{a: 1}]);
		expect(lastRequest()).toMatchObject({url: BASE_API_URL + path, method: "POST", body: JSON.stringify([{a: 1}])});
	});
});
