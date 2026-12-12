import {jest} from '@jest/globals';

/**
 * Separate file from foreground.test.js, as foreground.js runs when imported, and here it needs to run without `kernel`.
 */
describe('foreground startup errors', () => {
	it('forwards an error when kernel is not defined, and still patches history', async () => {
		jest.spyOn(console, 'error').mockImplementation(() => {
		});
		let errorEvents = [];
		window.addEventListener("__utn_ba_event_foreground_error", e => errorEvents.push(JSON.parse(e.detail)));
		let locationChanges = 0;
		window.addEventListener("locationchange", () => locationChanges++);

		await import('./foreground.js');

		expect(errorEvents.length).toBe(1);
		expect(errorEvents[0]).toMatchObject({
			name: "kernelEvents",
			errorName: "ReferenceError",
			message: "kernel is not defined",
		});

		// The history patching is wrapped separately, so it still works:
		window.history.pushState(null, "", "/autogestion/grado/calendario");
		expect(locationChanges).toBe(1);
	});
});
