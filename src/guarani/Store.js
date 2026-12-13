const HASHED_STUDENT_ID_DATASTORE_KEY = "UtnBaHelper.HashedStudentId";
const LAST_TIME_COLLECTED_DATASTORE_KEY = "UtnBaHelper.DataCollector";

export class Store {
	async readHashedStudentIdFromStore() {
		let result = await chrome.storage.local.get(HASHED_STUDENT_ID_DATASTORE_KEY);
		return result[HASHED_STUDENT_ID_DATASTORE_KEY];
	}

	async saveHashedStudentIdToStore(hashedStudentId) {
		return chrome.storage.local.set({[HASHED_STUDENT_ID_DATASTORE_KEY]: hashedStudentId});
	}

	/**
	 * Returns, for the given student, the last time (epoch ms) each kind of data was collected, by kind. E.g.: {schedules: 1700000000000}
	 */
	async readLastTimeCollected(hashedStudentId) {
		let lastTimeCollectedByHashedStudentId = await this.#readLastTimeCollectedByHashedStudentId();
		return lastTimeCollectedByHashedStudentId[hashedStudentId] || {};
	}

	async saveLastTimeCollected(hashedStudentId, lastTimeCollected) {
		let lastTimeCollectedByHashedStudentId = await this.#readLastTimeCollectedByHashedStudentId();
		lastTimeCollectedByHashedStudentId[hashedStudentId] = lastTimeCollected;
		return chrome.storage.local.set({[LAST_TIME_COLLECTED_DATASTORE_KEY]: lastTimeCollectedByHashedStudentId});
	}

	async #readLastTimeCollectedByHashedStudentId() {
		let result = await chrome.storage.local.get(LAST_TIME_COLLECTED_DATASTORE_KEY);
		return result[LAST_TIME_COLLECTED_DATASTORE_KEY] || {};
	}
}
