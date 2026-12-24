import {jest} from '@jest/globals';
import {provideSchedule} from '../../plan/PlanSchedule.js';
import {PlanExporter} from './PlanExporter.js';

const PLAN = {
	planCode: "K23",
	planCourses: [
		{courseCode: "100001", courseName: "Física I", level: 1, dependencies: []},
		{courseCode: "100002", courseName: "Física II", level: 1, dependencies: []},
	],
	coursesHistory: {courses: [], finalExams: [{courseCode: "100001", isPassed: true}]},
};

describe('PlanExporter', () => {
	let downloads;
	let click = selector => document.querySelector(selector).click();

	beforeEach(() => {
		// jsdom has no canvas nor modal dialogs.
		let context = new Proxy({}, {get: (target, name) => name === "measureText" ? text => ({width: text.length * 4}) : target[name] ?? (() => undefined)});
		HTMLCanvasElement.prototype.getContext = () => context;
		HTMLCanvasElement.prototype.toBlob = (callback, type) => callback(new Blob(["png"], {type}));
		HTMLDialogElement.prototype.showModal = function () {
			this.open = true;
		};
		HTMLDialogElement.prototype.close = function () {
			this.dispatchEvent(new Event("close"));
		};
		downloads = [];
		URL.createObjectURL = blob => `blob:${blob.type}`;
		URL.revokeObjectURL = () => undefined;
		jest.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function () {
			downloads.push([this.download, this.href]);
		});
		document.body.innerHTML = `<div id="container"></div>`;
		new PlanExporter(document.querySelector("#container"), PLAN);
		click(".uh-plan-exporter button");
	});

	it('shows a preview and closes', () => {
		expect(document.querySelector("dialog .preview canvas")).not.toBeNull();
		click("[data-action=close]");
		expect(document.querySelector("dialog")).toBeNull();
	});

	it('previews the xlsx with the chosen options', () => {
		click("[data-value=xlsx]");
		click("[data-value=pending]");
		let rows = document.querySelectorAll(".uh-spreadsheet tbody tr");
		expect(rows.length).toBe(1);
		expect(rows[0].cells[4].style.backgroundColor).not.toBe("");
		click("[data-value=no]");
		expect(document.querySelector(".uh-spreadsheet tbody tr").cells[4].style.backgroundColor).toBe("");
		expect(document.querySelector("[data-value=pending]").getAttribute("aria-pressed")).toBe("true");
	});

	it('keeps the format buttons and the dropdown of the phones in step', () => {
		let select = document.querySelector("select[name=format]");
		select.value = "xlsx";
		select.dispatchEvent(new Event("change", {bubbles: true}));
		expect(document.querySelector(".uh-spreadsheet")).not.toBeNull();
		expect(document.querySelector("[data-value=xlsx]").getAttribute("aria-pressed")).toBe("true");
		click("[data-value=png]");
		expect(select.value).toBe("png");
	});

	it('can be arranged by year only if there is a planner', () => {
		expect(document.querySelector("[data-segment=grouping]")).toBeNull();
		click("[data-action=close]");
		provideSchedule(() => ({isByYear: true, endYear: null, courses: PLAN.planCourses}));
		click(".uh-plan-exporter button");
		expect(document.querySelector("[data-segment=grouping][data-value=year]").getAttribute("aria-pressed")).toBe("true");
		click("[data-value=xlsx]");
		expect(document.querySelector(".grouping").hidden).toBe(true);
		provideSchedule(null);
	});

	it.each([
		["pdf", "blob:application/pdf"],
		["png", "blob:image/png"],
		["xlsx", "blob:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
	])('downloads the %s', async (format, url) => {
		click(`[data-value=${format}]`);
		click("[data-action=download]");
		await new Promise(resolve => setTimeout(resolve));
		expect(downloads).toEqual([[`plan-K23.${format}`, url]]);
		expect(document.querySelector("dialog")).toBeNull();
	});
});
