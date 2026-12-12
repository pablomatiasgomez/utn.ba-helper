import {jest} from '@jest/globals';
import {DataCollector} from './DataCollector.js';
import {Store} from './Store.js';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const STUDENT_ID = "123.456-7";
const HASHED_STUDENT_ID = -2040108157; // Fixed on purpose: changing the hash would break the link with the data already in the backend.

describe('DataCollector', () => {
	let store;
	let pagesDataParser;
	let apiConnector;
	let dataCollector;
	let now;

	beforeEach(() => {
		now = new Date(2024, 5, 1).getTime();
		jest.spyOn(Date, 'now').mockImplementation(() => now);

		store = new Store();
		pagesDataParser = {
			getStudentId: jest.fn(() => STUDENT_ID),
			getClassSchedules: jest.fn(async () => [{classCode: "K4053"}]),
			getProfessorClassesFromSurveys: jest.fn(async () => [{classCode: "K5054"}]),
			getStudentPlanCourses: jest.fn(async () => [{courseCode: "082041"}]),
		};
		apiConnector = {
			postClassSchedules: jest.fn(async () => undefined),
			postCourses: jest.fn(async () => undefined),
			logUserStat: jest.fn(async () => undefined),
		};
		dataCollector = new DataCollector(store, pagesDataParser, apiConnector);
	});

	afterEach(() => {
		Date.now.mockRestore();
	});

	describe('collectBackgroundDataIfNeeded', () => {
		it('saves the hashed student id, to be used from kolla', async () => {
			await dataCollector.collectBackgroundDataIfNeeded();
			expect(await store.readHashedStudentIdFromStore()).toBe(HASHED_STUDENT_ID);
		});

		it('collects everything on the first run and saves when it was collected', async () => {
			await dataCollector.collectBackgroundDataIfNeeded();

			expect(apiConnector.postClassSchedules).toHaveBeenCalledWith([{classCode: "K4053"}, {classCode: "K5054"}]);
			expect(apiConnector.postCourses).toHaveBeenCalledWith([{courseCode: "082041"}]);
			expect(await store.readLastTimeCollected(HASHED_STUDENT_ID)).toEqual({schedules: now, planCourses: now});
		});

		it('does not post empty class schedules, but still considers them collected', async () => {
			pagesDataParser.getClassSchedules.mockResolvedValue([]);
			pagesDataParser.getProfessorClassesFromSurveys.mockResolvedValue([]);

			await dataCollector.collectBackgroundDataIfNeeded();

			expect(apiConnector.postClassSchedules).not.toHaveBeenCalled();
			expect((await store.readLastTimeCollected(HASHED_STUDENT_ID)).schedules).toBe(now);
		});

		it('does not collect again before the min time of each kind', async () => {
			await dataCollector.collectBackgroundDataIfNeeded();
			jest.clearAllMocks();

			now += ONE_DAY_MS - 1;
			await dataCollector.collectBackgroundDataIfNeeded();

			expect(apiConnector.postClassSchedules).not.toHaveBeenCalled();
			expect(apiConnector.postCourses).not.toHaveBeenCalled();
		});

		it('collects class schedules every day and plan courses every 180 days', async () => {
			let firstRun = now;
			await dataCollector.collectBackgroundDataIfNeeded();
			jest.clearAllMocks();

			now += ONE_DAY_MS + 1;
			await dataCollector.collectBackgroundDataIfNeeded();
			expect(apiConnector.postClassSchedules).toHaveBeenCalledTimes(1);
			expect(apiConnector.postCourses).not.toHaveBeenCalled();
			expect(await store.readLastTimeCollected(HASHED_STUDENT_ID)).toEqual({schedules: now, planCourses: firstRun});
			jest.clearAllMocks();

			now = firstRun + ONE_DAY_MS * 180 + 1;
			await dataCollector.collectBackgroundDataIfNeeded();
			expect(apiConnector.postClassSchedules).toHaveBeenCalledTimes(1);
			expect(apiConnector.postCourses).toHaveBeenCalledTimes(1);
		});

		it('keeps the collection times of each student separately', async () => {
			await dataCollector.collectBackgroundDataIfNeeded();
			jest.clearAllMocks();

			// Another student logs in, in the same browser:
			pagesDataParser.getStudentId.mockReturnValue("1.234-5");
			await new DataCollector(store, pagesDataParser, apiConnector).collectBackgroundDataIfNeeded();

			expect(apiConnector.postClassSchedules).toHaveBeenCalledTimes(1);
			expect(apiConnector.postCourses).toHaveBeenCalledTimes(1);
		});

		it('throws when a collection fails, keeping the collection times of the ones that succeeded', async () => {
			pagesDataParser.getStudentPlanCourses.mockRejectedValue(new Error("Guaraní failure"));

			await expect(dataCollector.collectBackgroundDataIfNeeded()).rejects.toThrow("Guaraní failure");

			expect(apiConnector.postClassSchedules).toHaveBeenCalledTimes(1);
			expect(await store.readLastTimeCollected(HASHED_STUDENT_ID)).toEqual({schedules: now});
		});

		it('only retries the collections that failed', async () => {
			pagesDataParser.getStudentPlanCourses.mockRejectedValueOnce(new Error("Guaraní failure"));
			await expect(dataCollector.collectBackgroundDataIfNeeded()).rejects.toThrow("Guaraní failure");
			jest.clearAllMocks();

			now += 1000;
			await dataCollector.collectBackgroundDataIfNeeded();

			expect(apiConnector.postClassSchedules).not.toHaveBeenCalled();
			expect(apiConnector.postCourses).toHaveBeenCalledTimes(1);
			expect(await store.readLastTimeCollected(HASHED_STUDENT_ID)).toEqual({schedules: now - 1000, planCourses: now});
		});
	});

	describe('logUserStat', () => {
		it('sends the stats with the hashed student id', async () => {
			await dataCollector.logUserStat(50, 40, 7.5, 6.5, 20, 3);
			expect(apiConnector.logUserStat).toHaveBeenCalledWith(HASHED_STUDENT_ID, 50, 40, 7.5, 6.5, 20, 3);
		});

		it('resolves the student id only once', async () => {
			await dataCollector.logUserStat(1, 1, 1, 1, 1, 1);
			await dataCollector.collectBackgroundDataIfNeeded();
			expect(pagesDataParser.getStudentId).toHaveBeenCalledTimes(1);
		});
	});
});
