import {createToolbar} from './Toolbar.js';

describe('createToolbar', () => {
	let setWidths = (toolbar, scrollWidth, clientWidth) => {
		Object.defineProperty(toolbar, "scrollWidth", {value: scrollWidth, configurable: true});
		Object.defineProperty(toolbar, "clientWidth", {value: clientWidth, configurable: true});
	};
	let addSomething = async toolbar => {
		toolbar.append(document.createElement("div"));
		await Promise.resolve(); // The observer runs right after.
	};

	it('only wraps when the controls do not fit in one row', async () => {
		let toolbar = createToolbar();
		setWidths(toolbar, 700, 700);
		await addSomething(toolbar);
		expect(toolbar.classList.contains("wrapped")).toBe(false);

		setWidths(toolbar, 701, 700);
		await addSomething(toolbar);
		expect(toolbar.classList.contains("wrapped")).toBe(true);

		setWidths(toolbar, 700, 700);
		await addSomething(toolbar);
		expect(toolbar.classList.contains("wrapped")).toBe(false);
	});
});
