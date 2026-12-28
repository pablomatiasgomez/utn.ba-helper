import {jest} from '@jest/globals';

const initializeEmbrace = jest.fn();
jest.unstable_mockModule('../Embrace.js', () => ({initializeEmbrace}));

/**
 * main.js runs when imported (it is a content script), so we only check here whether it starts or not.
 */
describe('main startup', () => {
	beforeEach(() => {
		jest.resetModules(); // So that main.js runs again on each import.
		window.history.replaceState(null, "", "/autogestion/grado/noticias");
	});

	it('does nothing in the maintenance page', async () => {
		document.title = "Sitio en Mantenimiento";
		await import('./main.js');
		expect(initializeEmbrace).not.toHaveBeenCalled();
	});

	it('starts in any other page', async () => {
		document.title = "Grado - Noticias";
		await import('./main.js');
		expect(initializeEmbrace).toHaveBeenCalledTimes(1);
	});
});
