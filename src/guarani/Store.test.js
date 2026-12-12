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

		it('removes the legacy key from the sync storage when saving, without migrating it', async () => {
			await chrome.storage.sync.set({"UtnBaHelper.HashedStudentId": -111});
			expect(await store.readHashedStudentIdFromStore()).toBeUndefined();

			await store.saveHashedStudentIdToStore(-123456);
			expect(await chrome.storage.sync.get(null)).toEqual({});
			expect(await store.readHashedStudentIdFromStore()).toBe(-123456);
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

		it('removes the legacy key from the page localStorage, without migrating it', async () => {
			localStorage.setItem("UtnBaHelper.DataCollector", JSON.stringify({1: {schedules: 1000}}));
			expect(await store.readLastTimeCollected(1)).toEqual({});
			expect(localStorage.getItem("UtnBaHelper.DataCollector")).toBeNull();
		});
	});
});
