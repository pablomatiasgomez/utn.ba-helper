import {SegmentedControl} from './SegmentedControl.js';

describe('SegmentedControl', () => {
	it('marks only the current value as pressed', () => {
		document.body.innerHTML = SegmentedControl({name: "view", label: "Vista", value: "year", options: [{value: "level", text: "Por nivel"}, {value: "year", text: "Por año"}]});
		expect(document.querySelector("[role=group]").getAttribute("aria-label")).toBe("Vista");
		expect(Array.from(document.querySelectorAll("button")).map(button => [button.dataset.value, button.getAttribute("aria-pressed")])).toEqual([["level", "false"], ["year", "true"]]);
	});
});
