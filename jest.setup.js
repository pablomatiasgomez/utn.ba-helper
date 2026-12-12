import {TextEncoder, TextDecoder} from 'util';

global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

/**
 * In-memory fake of a chrome.storage area (local, sync), using the promise based API.
 * Values are JSON cloned on the way in and out, like the real storage (which serializes them),
 * so tests catch code that relies on mutating an object it read without saving it.
 */
class FakeStorageArea {
	#data = {};

	async get(keys) {
		if (keys === null || keys === undefined) return JSON.parse(JSON.stringify(this.#data));
		let defaults = typeof keys === "string" ? {[keys]: undefined}
			: Array.isArray(keys) ? Object.fromEntries(keys.map(key => [key, undefined]))
				: keys;
		let result = {};
		for (let [key, defaultValue] of Object.entries(defaults)) {
			let value = key in this.#data ? this.#data[key] : defaultValue;
			if (value !== undefined) result[key] = JSON.parse(JSON.stringify(value));
		}
		return result;
	}

	async set(items) {
		for (let [key, value] of Object.entries(items)) {
			this.#data[key] = JSON.parse(JSON.stringify(value));
		}
	}

	async remove(keys) {
		for (let key of (Array.isArray(keys) ? keys : [keys])) {
			delete this.#data[key];
		}
	}

	clear() {
		this.#data = {};
	}
}

// Mock chrome APIs
global.chrome = {
	runtime: {
		sendMessage: () => {
		},
		getURL: (path) => `chrome-extension://test-extension/${path}`,
	},
	storage: {
		local: new FakeStorageArea(),
		sync: new FakeStorageArea(),
	},
};

beforeEach(() => {
	chrome.storage.local.clear();
	chrome.storage.sync.clear();
	localStorage.clear();
});
