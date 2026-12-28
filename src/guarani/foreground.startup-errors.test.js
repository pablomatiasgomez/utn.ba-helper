import {jest} from '@jest/globals';

/**
 * Separate file from foreground.test.js, as foreground.js runs when imported, and here it needs to run without `kernel`.
 */
describe('foreground without kernel', () => {
	let errorEvents = [];
	let listener = e => errorEvents.push(JSON.parse(e.detail));

	beforeEach(() => {
		jest.resetModules(); // So that foreground.js runs again on each import.
		jest.spyOn(console, 'error').mockImplementation(() => {
		});
		errorEvents.length = 0;
		window.addEventListener("__utn_ba_event_foreground_error", listener);
	});

	afterEach(() => {
		window.removeEventListener("__utn_ba_event_foreground_error", listener);
		console.error.mockRestore();
	});

	let loadForeground = async (path, title) => {
		window.history.replaceState(null, "", path);
		document.title = title;
		await import('./foreground.js');
	};

	let expectHistoryToBePatched = () => {
		let locationChanges = 0;
		let onLocationChange = () => locationChanges++;
		window.addEventListener("locationchange", onLocationChange);
		window.history.pushState(null, "", "/autogestion/grado/calendario");
		window.removeEventListener("locationchange", onLocationChange);
		expect(locationChanges).toBeGreaterThan(0);
	};

	// The first test to run is the one that proves that the history is patched, as the patches are kept between tests.
	it('forwards an error in a grado page, and still patches history', async () => {
		await loadForeground("/autogestion/grado/inicio_alumno", "Grado - Carreras");

		expect(errorEvents.length).toBe(1);
		expect(errorEvents[0]).toMatchObject({
			name: "kernelEvents",
			errorName: "ReferenceError",
			message: "kernel is not defined",
		});
		// The history patching is wrapped separately, so it still works:
		expectHistoryToBePatched();
	});

	it.each([
		["the landing page", "/autogestion/", "Autogestion - UTN FRBA"],
		["the maintenance page, served under a grado url", "/autogestion/grado/noticias", "Sitio en Mantenimiento"],
	])('does not forward an error in %s', async (_, path, title) => {
		await loadForeground(path, title);
		expect(errorEvents).toEqual([]);
	});

	it('forwards an error in a grado page with an unknown title', async () => {
		await loadForeground("/autogestion/grado/noticias", "Otro titulo");
		expect(errorEvents.length).toBe(1);
	});
});
