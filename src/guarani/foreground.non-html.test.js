/**
 * Separate file from foreground.test.js, as foreground.js runs when imported, and here it needs to run in a non-HTML document.
 */
describe('foreground in non-HTML documents', () => {
	it('does nothing in a PDF document, where kernel is not defined', async () => {
		Object.defineProperty(document, "contentType", {value: "application/pdf", configurable: true});
		let errorEvents = [];
		window.addEventListener("__utn_ba_event_foreground_error", e => errorEvents.push(e));
		let originalPushState = window.history.pushState;

		await import('./foreground.js');

		expect(errorEvents).toEqual([]);
		expect(window.history.pushState).toBe(originalPushState);
	});
});
