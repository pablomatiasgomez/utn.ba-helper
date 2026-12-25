import './PlanExporter.css';

import {STATUSES, getExportData} from '../../plan/export/ExportData.js';
import {getPlanSheet} from '../../plan/export/PlanSheet.js';
import {createTextMeasurer, drawSheetOnCanvas} from '../CanvasSheet.js';
import {createPdf} from '../../plan/export/PdfSheet.js';
import {createSpreadsheet, getSpreadsheetRows} from '../../plan/export/Spreadsheet.js';
import {readSchedule} from '../../plan/PlanSchedule.js';
import {Button} from '../atoms/Button.js';
import {Select} from '../atoms/Select.js';
import {SegmentedControl} from '../molecules/SegmentedControl.js';
import {SpreadsheetPreview} from '../molecules/SpreadsheetPreview.js';

const PNG_SCALE = 3;
const FORMATS = [["pdf", "PDF"], ["png", "PNG"], ["xlsx", "XLSX"]];

// Hands a file over to the browser so it gets downloaded.
function download(blob, fileName) {
	let url = URL.createObjectURL(blob);
	let link = document.createElement("a");
	link.href = url;
	link.download = fileName;
	link.click();
	setTimeout(() => URL.revokeObjectURL(url), 60 * 1000);
}

// The export button and its window. You pick the format, see how it looks and download it.
export class PlanExporter {
	#container;
	#plan;
	#dialog;
	#data;
	#options = {format: "pdf", content: "all", grouping: "level", color: "yes"};

	// The button goes inside the container. The plan is {planCode, planCourses, coursesHistory}.
	constructor(container, plan) {
		this.#container = container;
		this.#plan = plan;
		let div = document.createElement("div");
		div.className = "uh-plan-exporter";
		div.innerHTML = Button({text: "Exportar", icon: "export", variant: "dark"});
		div.firstElementChild.addEventListener("click", () => this.#open());
		this.#container.appendChild(div);
	}

	#open() {
		// If there is a planner in the page we start with what you were looking at.
		let schedule = readSchedule();
		this.#options.grouping = schedule?.isByYear ? "year" : "level";
		if (schedule) this.#options.content = schedule.isPendingOnly ? "pending" : "all";
		this.#data = getExportData({...this.#plan, schedule, date: new Date()});
		this.#dialog = document.createElement("dialog");
		this.#dialog.className = "uh-export-dialog";
		this.#dialog.setAttribute("aria-label", "Exportar");
		let toOptions = options => options.map(([value, text]) => ({value, text}));
		let control = (name, label, options) => SegmentedControl({name, label, value: this.#options[name], options: toOptions(options)});
		this.#dialog.innerHTML = `
			<div class="title"><h3>Exportar</h3>${Button({icon: "close", variant: "round", "aria-label": "Cerrar", "data-action": "close"})}</div>
			<div class="options">
				<div class="format">
					${control("format", "Formato", FORMATS)}
					${Select({options: toOptions(FORMATS), value: this.#options.format, name: "format", "aria-label": "Formato"})}
				</div>
				<div class="content">
					${control("content", "Contenido", [["all", "Plan completo"], ["pending", "Solo lo pendiente"]])}
					${schedule ? `<div class="grouping">${control("grouping", "Organización", [["level", "Por nivel"], ["year", "Por año"]])}</div>` : ""}
					${control("color", "Color", [["yes", "Con color"], ["no", "Sin color"]])}
				</div>
				${Button({text: "Descargar", icon: "download", variant: "dark", "data-action": "download"})}
			</div>
			<div class="preview" tabindex="0" role="region" aria-label="Vista previa"></div>
		`;
		this.#dialog.addEventListener("click", e => {
			let segment = e.target.closest("[data-segment]");
			if (segment) return this.#setOption(segment.dataset.segment, segment.dataset.value);
			let action = e.target.closest("[data-action]")?.dataset.action;
			if (action === "close") this.#dialog.close();
			if (action === "download") return this.#download();
		});
		this.#dialog.addEventListener("change", e => this.#setOption(e.target.name, e.target.value));
		this.#dialog.addEventListener("close", () => this.#dialog.remove());
		this.#container.appendChild(this.#dialog);
		this.#dialog.showModal();
		this.#renderPreview();
	}

	#setOption(name, value) {
		this.#options[name] = value;
		this.#dialog.querySelectorAll(`[data-segment="${name}"]`).forEach(button => button.setAttribute("aria-pressed", String(button.dataset.value === value)));
		let select = this.#dialog.querySelector(`select[name="${name}"]`);
		if (select) select.value = value;
		this.#renderPreview();
	}

	get #isColored() {
		return this.#options.color === "yes";
	}

	#getSheet() {
		return getPlanSheet(this.#data, {content: this.#options.content, isColored: this.#isColored, isByYear: this.#options.grouping === "year", measure: createTextMeasurer()});
	}

	#renderPreview() {
		let previewDiv = this.#dialog.querySelector(".preview");
		let groupingDiv = this.#dialog.querySelector(".grouping");
		if (groupingDiv) groupingDiv.hidden = this.#options.format === "xlsx"; // It is always one row per course.
		if (this.#options.format === "xlsx") {
			let {titles, rows, statusColumn} = getSpreadsheetRows(this.#data, this.#options.content);
			previewDiv.innerHTML = SpreadsheetPreview({
				titles,
				rows: rows.map(({values, status}) => ({values, background: this.#isColored ? STATUSES[status].background : null})),
				coloredColumn: statusColumn,
			});
			return;
		}
		let canvas = document.createElement("canvas");
		canvas.setAttribute("role", "img");
		canvas.setAttribute("aria-label", `Hoja con el plan, una columna por ${this.#options.grouping === "year" ? "año" : "nivel"}`);
		drawSheetOnCanvas(canvas, this.#getSheet(), 2);
		previewDiv.replaceChildren(canvas);
	}

	async #download() {
		let {format, content} = this.#options;
		let fileName = `plan-${this.#data.planCode}${content === "pending" ? "-pendiente" : ""}.${format}`;
		if (format === "xlsx") {
			download(new Blob([createSpreadsheet(this.#data, {content, isColored: this.#isColored})], {type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}), fileName);
		} else if (format === "pdf") {
			download(new Blob([createPdf(this.#getSheet())], {type: "application/pdf"}), fileName);
		} else {
			let canvas = document.createElement("canvas");
			drawSheetOnCanvas(canvas, this.#getSheet(), PNG_SCALE);
			download(await new Promise(resolve => canvas.toBlob(resolve, "image/png")), fileName);
		}
		this.#dialog.close();
	}
}
