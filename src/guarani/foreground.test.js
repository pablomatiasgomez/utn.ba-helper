import {jest} from '@jest/globals';

const KERNEL_EVENTS = ["comision_preinscripta", "comision_despreinscripta", "setear_comisiones_insc_alternativa"];

/**
 * foreground.js runs when imported (it is a MAIN world content script), patching window.history and subscribing to
 * Guaraní's `kernel.evts`. We provide a fake `kernel` that keeps the subscribed callbacks.
 */
let kernelCallbacks = {};
// Saved here because jest's clearMocks (see jest.config.js) clears the mock calls before each test.
let escucharCalls;
beforeAll(async () => {
	global.kernel = {
		evts: {
			escuchar: jest.fn((name, callback) => kernelCallbacks[name] = callback),
		},
	};
	await import('./foreground.js');
	escucharCalls = kernel.evts.escuchar.mock.calls.slice();
});

afterAll(() => {
	delete global.kernel;
});

// Records the window events with the given name dispatched during each test of the describe block that calls it.
const recordEvents = name => {
	let events = [];
	let listener = e => events.push(e);
	beforeEach(() => {
		events.length = 0;
		window.addEventListener(name, listener);
	});
	afterEach(() => window.removeEventListener(name, listener));
	return events;
};

describe('foreground locationchange', () => {
	let events = recordEvents("locationchange");

	it('dispatches locationchange on pushState, keeping its behavior', () => {
		window.history.pushState({a: 1}, "", "/autogestion/grado/calendario");
		expect(events.length).toBe(1);
		expect(window.location.pathname).toBe("/autogestion/grado/calendario");
		expect(window.history.state).toEqual({a: 1});
	});

	it('dispatches locationchange on replaceState, keeping its behavior', () => {
		window.history.replaceState(null, "", "/autogestion/grado/examen");
		expect(events.length).toBe(1);
		expect(window.location.pathname).toBe("/autogestion/grado/examen");
	});

	it('dispatches locationchange on popstate', () => {
		window.dispatchEvent(new PopStateEvent("popstate"));
		expect(events.length).toBe(1);
	});
});

describe('foreground kernel events', () => {
	it('subscribes to the kernel events used by the extension', () => {
		expect(escucharCalls).toEqual(KERNEL_EVENTS.map(name => [name, expect.any(Function), true]));
	});

	it.each(KERNEL_EVENTS)('forwards %s as a window event, with its data', (name) => {
		let events = [];
		let listener = e => events.push(e);
		window.addEventListener(`__utn_ba_event_${name}`, listener);

		kernelCallbacks[name]({id: 123});

		window.removeEventListener(`__utn_ba_event_${name}`, listener);
		expect(events.length).toBe(1);
		expect(events[0].detail).toEqual({id: 123});
	});
});

describe('foreground error forwarding', () => {
	let errorEvents = recordEvents("__utn_ba_event_foreground_error");

	beforeEach(() => {
		jest.spyOn(console, 'error').mockImplementation(() => {
		});
	});

	afterEach(() => {
		console.error.mockRestore();
	});

	it('forwards errors thrown while handling a kernel event, as a JSON string', () => {
		let originalDispatchEvent = window.dispatchEvent.bind(window);
		jest.spyOn(window, 'dispatchEvent').mockImplementation(event => {
			if (event.type === "__utn_ba_event_comision_preinscripta") throw new TypeError("Something failed");
			return originalDispatchEvent(event);
		});

		expect(() => kernelCallbacks["comision_preinscripta"]({})).not.toThrow();
		window.dispatchEvent.mockRestore();

		expect(errorEvents.length).toBe(1);
		let detail = JSON.parse(errorEvents[0].detail);
		expect(detail).toMatchObject({
			name: "kernelEvent.comision_preinscripta",
			errorName: "TypeError",
			message: "Something failed",
		});
		expect(detail.stack).toContain("Something failed");
	});
});
