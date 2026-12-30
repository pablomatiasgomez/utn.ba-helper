import {Store} from './Store.js';

describe('Store', () => {
	let store;

	beforeEach(() => {
		store = new Store();
	});

	describe('hashedStudentId', () => {
		it('returns undefined when nothing was saved', async () => {
			expect(await store.readHashedStudentIdFromStore()).toBeUndefined();
		});

		it('reads what was saved, from the local storage', async () => {
			await store.saveHashedStudentIdToStore(-123456);
			expect(await store.readHashedStudentIdFromStore()).toBe(-123456);
			expect(await chrome.storage.local.get("UtnBaHelper.HashedStudentId")).toEqual({"UtnBaHelper.HashedStudentId": -123456});
		});
	});

	describe('lastTimeCollected', () => {
		it('returns an empty object when nothing was saved', async () => {
			expect(await store.readLastTimeCollected(1)).toEqual({});
		});

		it('reads what was saved, from the local storage', async () => {
			await store.saveLastTimeCollected(1, {schedules: 1000});
			expect(await store.readLastTimeCollected(1)).toEqual({schedules: 1000});
			expect(await chrome.storage.local.get("UtnBaHelper.DataCollector")).toEqual({"UtnBaHelper.DataCollector": {1: {schedules: 1000}}});
		});

		it('keeps the data of each student separately', async () => {
			await store.saveLastTimeCollected(1, {schedules: 1000});
			await store.saveLastTimeCollected(2, {planCourses: 2000});
			expect(await store.readLastTimeCollected(1)).toEqual({schedules: 1000});
			expect(await store.readLastTimeCollected(2)).toEqual({planCourses: 2000});
		});

		it('overwrites the previous data of the same student', async () => {
			await store.saveLastTimeCollected(1, {schedules: 1000, planCourses: 500});
			await store.saveLastTimeCollected(1, {schedules: 3000});
			expect(await store.readLastTimeCollected(1)).toEqual({schedules: 3000});
		});
	});

	describe('coursePlan', () => {
		it('returns undefined when nothing was saved', async () => {
			expect(await store.readCoursePlan(1, "K23")).toBeUndefined();
		});

		it('keeps the plan of each student and each plan code separately', async () => {
			await store.saveCoursePlan(1, "K23", {version: 1});
			await store.saveCoursePlan(1, "K08", {version: 2});
			await store.saveCoursePlan(2, "K23", {version: 3});
			expect(await store.readCoursePlan(1, "K23")).toEqual({version: 1});
			expect(await store.readCoursePlan(1, "K08")).toEqual({version: 2});
			expect(await store.readCoursePlan(2, "K23")).toEqual({version: 3});
		});
	});
});
