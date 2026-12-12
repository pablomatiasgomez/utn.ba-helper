import {jest} from '@jest/globals';

/**
 * background.js registers its listener when imported, so we capture it from a fake chrome.runtime.onMessage.
 * The listener answers through the `resolve` callback (sendResponse), so we wrap it in a promise.
 */
let listener;
beforeAll(async () => {
	chrome.runtime.onMessage = {addListener: jest.fn(fn => listener = fn)};
	await import('./background.js');
});

const sendMessage = requestInfo => new Promise(resolve => {
	let keepChannelOpen = listener(requestInfo, {}, resolve);
	expect(keepChannelOpen).toBe(true);
});

const fakeResponse = ({status = 200, contentType = "text/html", body = ""}) => ({
	ok: status >= 200 && status < 300,
	status: status,
	headers: {get: name => name.toLowerCase() === "content-type" ? contentType : null},
	text: async () => typeof body === "string" ? body : new TextDecoder().decode(body),
	arrayBuffer: async () => (typeof body === "string" ? new TextEncoder().encode(body) : body).buffer,
});

describe('background fetch listener', () => {
	beforeEach(() => {
		global.fetch = jest.fn();
	});

	it('fetches with the given request info', async () => {
		fetch.mockResolvedValue(fakeResponse({body: "ok"}));
		let requestInfo = {url: "https://example.com/a", method: "POST", headers: {"X-Client": "x"}, body: "{}"};
		await sendMessage(requestInfo);
		expect(fetch).toHaveBeenCalledWith(requestInfo.url, requestInfo);
	});

	it('parses json responses', async () => {
		fetch.mockResolvedValue(fakeResponse({contentType: "application/json; charset=utf-8", body: `{"a":1}`}));
		expect(await sendMessage({url: "https://example.com"})).toEqual({a: 1});
	});

	it('returns text responses as they are', async () => {
		fetch.mockResolvedValue(fakeResponse({contentType: "text/html; charset=utf-8", body: "<p>hola</p>"}));
		expect(await sendMessage({url: "https://example.com"})).toBe("<p>hola</p>");
	});

	it('decodes iso-8859-1 responses (e.g. kolla)', async () => {
		// "Comisión" encoded as iso-8859-1, where "ó" is a single 0xF3 byte (invalid as utf-8).
		let body = new Uint8Array([0x43, 0x6f, 0x6d, 0x69, 0x73, 0x69, 0xf3, 0x6e]);
		fetch.mockResolvedValue(fakeResponse({contentType: "text/html; charset=iso-8859-1", body: body}));
		expect(await sendMessage({url: "https://kolla.frba.utn.edu.ar"})).toBe("Comisión");
	});

	it('returns a serializable error for unexpected statuses', async () => {
		fetch.mockResolvedValue(fakeResponse({status: 404, body: "Not found"}));
		expect(await sendMessage({url: "https://example.com/a"})).toEqual({
			error: {
				name: "Error",
				message: "Error executing GET https://example.com/a - Error: Got unexpected ResponseStatus: 404 - ResponseBody: Not found",
				status: 404,
			},
		});
	});

	it('returns a serializable error when the fetch fails', async () => {
		fetch.mockRejectedValue(new TypeError("Failed to fetch"));
		expect(await sendMessage({url: "https://example.com/a", method: "POST"})).toEqual({
			error: {
				name: "TypeError",
				message: "Error executing POST https://example.com/a - TypeError: Failed to fetch",
				status: undefined,
			},
		});
	});

	describe('rate limiting', () => {
		beforeEach(() => {
			jest.useFakeTimers();
			jest.spyOn(console, 'warn').mockImplementation(() => {
			});
		});

		afterEach(() => {
			jest.useRealTimers();
			console.warn.mockRestore();
		});

		it('retries after 1 second on 429', async () => {
			fetch
				.mockResolvedValueOnce(fakeResponse({status: 429}))
				.mockResolvedValueOnce(fakeResponse({status: 429}))
				.mockResolvedValueOnce(fakeResponse({body: "ok"}));

			let response = sendMessage({url: "https://example.com"});
			await jest.advanceTimersByTimeAsync(999);
			expect(fetch).toHaveBeenCalledTimes(1);
			await jest.advanceTimersByTimeAsync(1001);

			expect(await response).toBe("ok");
			expect(fetch).toHaveBeenCalledTimes(3);
		});
	});
});
