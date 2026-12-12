import {jest} from '@jest/globals';
import {backgroundFetch} from './BackgroundMessaging.js';
import {ExtensionMessageError} from './guarani/Errors.js';

describe('backgroundFetch', () => {
	beforeEach(() => {
		chrome.runtime.sendMessage = jest.fn();
	});

	it('sends the options to the background and returns its response', async () => {
		chrome.runtime.sendMessage.mockResolvedValue({some: "data"});
		let options = {url: "https://example.com/a?b=1", method: "POST", body: "{}"};
		await expect(backgroundFetch(options)).resolves.toEqual({some: "data"});
		expect(chrome.runtime.sendMessage).toHaveBeenCalledWith(options);
	});

	it('throws an HttpError when the background returns an error with status', async () => {
		chrome.runtime.sendMessage.mockResolvedValue({error: {name: "Error", message: "Got 404", status: 404}});
		await expect(backgroundFetch({url: "https://example.com/a?b=1"})).rejects.toMatchObject({
			name: "HttpError(404 GET https://example.com/a)",
			message: "Got 404",
		});
	});

	it('throws an error named after the original one when the background returns an error without status', async () => {
		chrome.runtime.sendMessage.mockResolvedValue({error: {name: "TypeError", message: "Failed to fetch"}});
		await expect(backgroundFetch({url: "https://example.com/a", method: "POST"})).rejects.toMatchObject({
			name: "TypeError(POST https://example.com/a)",
			message: "Failed to fetch",
		});
	});

	it.each([
		"A listener indicated an asynchronous response by returning true, but the message channel closed before a response was received",
		"Could not establish connection. Receiving end does not exist.",
	])('wraps known messaging errors in an ExtensionMessageError: %s', async (message) => {
		let cause = new Error(message);
		chrome.runtime.sendMessage.mockRejectedValue(cause);
		let promise = backgroundFetch({url: "https://example.com"});
		await expect(promise).rejects.toBeInstanceOf(ExtensionMessageError);
		await expect(promise).rejects.toMatchObject({message: message, cause: cause});
	});

	it('rethrows other messaging errors as they are', async () => {
		let error = new Error("Something else");
		chrome.runtime.sendMessage.mockRejectedValue(error);
		await expect(backgroundFetch({url: "https://example.com"})).rejects.toBe(error);
	});
});
