const HASHED_STUDENT_ID_DATASTORE_KEY = "UtnBaHelper.HashedStudentId";
const LAST_TIME_COLLECTED_DATASTORE_KEY = "UtnBaHelper.DataCollector";

export class Store {
	async readHashedStudentIdFromStore() {
		let result = await chrome.storage.local.get(HASHED_STUDENT_ID_DATASTORE_KEY);
		return result[HASHED_STUDENT_ID_DATASTORE_KEY];
	}

	async saveHashedStudentIdToStore(hashedStudentId) {
		// This used to be stored in chrome.storage.sync. It is saved on every handled Guaraní page, so there is no need to migrate it.
		// TODO remove this cleanup once most users have updated.
		// Only removing when present, as every sync write (even a remove) counts towards its write quota.
		let legacy = await chrome.storage.sync.get(HASHED_STUDENT_ID_DATASTORE_KEY);
		if (HASHED_STUDENT_ID_DATASTORE_KEY in legacy) await chrome.storage.sync.remove(HASHED_STUDENT_ID_DATASTORE_KEY);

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
		// This used to be stored in the page's localStorage, which is shared with Guaraní. Now it lives in the extension storage.
		// TODO remove this cleanup once most users have updated.
		localStorage.removeItem(LAST_TIME_COLLECTED_DATASTORE_KEY);

		let result = await chrome.storage.local.get(LAST_TIME_COLLECTED_DATASTORE_KEY);
		return result[LAST_TIME_COLLECTED_DATASTORE_KEY] || {};
	}
}
