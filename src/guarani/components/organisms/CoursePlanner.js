import './CoursePlanner.css';

import {CoursePlan} from '../../plan/CoursePlan.js';
import {FEBRUARY, getMomentLabel} from '../../plan/Moment.js';
import {getNews, getStatuses} from '../../plan/PlanNews.js';
import {getPriorities} from '../../plan/PlanPriorities.js';
import {getHistoryAt, getHistoryBefore} from '../../plan/PlanProjection.js';
import {provideSchedule} from '../../plan/PlanSchedule.js';
import {count} from '../../Text.js';
import {Button} from '../atoms/Button.js';
import {Select} from '../atoms/Select.js';
import {PlanLegend} from '../molecules/PlanLegend.js';
import {PlanSummary} from '../molecules/PlanSummary.js';
import {SegmentedControl} from '../molecules/SegmentedControl.js';
import {SyncSummary} from '../molecules/SyncSummary.js';
import {YearStepper} from '../molecules/YearStepper.js';
import {getPlannedSchedule} from '../plannedSchedule.js';
import {getConflictText, getNewsText} from '../planTexts.js';
import {scrollToCurrentYear, scrollToYear} from './boardScroll.js';
import {keepPending} from './keepPending.js';
import {openElectivePicker} from './openElectivePicker.js';
import {openPeriodPicker} from './openPeriodPicker.js';
import {arrangeByYear} from './PlanBoard.js';
import {enablePlanDragAndDrop} from './PlanDragAndDrop.js';
import {createPlanKeyboard} from './PlanKeyboard.js';
import {decorateCourses, sortCourses} from './PlanPainter.js';
import {openPopover} from './Popover.js';
import {Toaster} from './Toaster.js';

const VERSION = 1;
const TODAY = "today";

// The brain of the planner. It keeps your plan, draws it on top of the plan table and saves every change.
// renderPlan draws the table for some courses and history, so this can show the past and the future without knowing how it is drawn.
export class CoursePlanner {
	#options;
	#plan;
	#previous = null; // To undo: the plan before the last change and the course that changed.
	#synced;
	#view = TODAY;
	#isByYear = false;
	#isPendingOnly = false;
	#order;
	#toolbarDiv;
	#footerDiv;
	#toaster;
	#keyboard;
	#conflictIndex = 0;
	#summary;

	constructor(options) {
		this.#options = options;
	}

	async init() {
		let {store, hashedStudentId, planCode, planCourses, coursesHistory} = this.#options;
		let saved = await store.readCoursePlan(hashedStudentId, planCode);
		if (saved?.version !== VERSION) saved = undefined;
		this.#plan = new CoursePlan({planCode, planCourses, coursesHistory, today: new Date()}, saved && {planned: saved.planned, slots: saved.slots});
		this.#synced = saved?.synced || this.#getSyncedNow();
		this.#createElements();
		provideSchedule(() => getPlannedSchedule(this.#plan, {isByYear: this.#isByYear, isPendingOnly: this.#isPendingOnly}));
		this.#render();
	}

	#getSyncedNow() {
		return {date: Date.now(), statuses: getStatuses(this.#plan)};
	}

	#save() {
		let {store, hashedStudentId, planCode, runAsync} = this.#options;
		let {planned, slots} = this.#plan.saved;
		runAsync("CoursePlannerSave", () => store.saveCoursePlan(hashedStudentId, planCode, {version: VERSION, planned, slots, synced: this.#synced}));
	}

	// ----- Drawing

	#createElements() {
		let {actionsDiv, toolbarDiv, planDiv} = this.#options;
		actionsDiv.insertAdjacentHTML("beforeend", `
			${Button({text: " ", variant: "danger", hidden: true, "data-action": "conflicts"})}
			${Button({text: "Sincronizar", icon: "sync", "data-tip": "Sincronizar con historia académica", "aria-description": "Sincronizar con historia académica", "data-action": "sync"})}
		`);
		actionsDiv.querySelector("[data-action=conflicts]").addEventListener("click", () => this.#showNextConflict());
		actionsDiv.querySelector("[data-action=sync]").addEventListener("click", e => this.#sync(e.currentTarget));

		this.#toolbarDiv = document.createElement("div");
		this.#toolbarDiv.className = "uh-planner-toolbar";
		toolbarDiv.appendChild(this.#toolbarDiv);
		this.#toolbarDiv.addEventListener("click", e => this.#onToolbarClick(e));
		this.#toolbarDiv.addEventListener("change", e => {
			this.#isPendingOnly = e.target.value === "pending";
			this.#render();
			this.#toolbarDiv.querySelector("select").focus();
		});

		this.#footerDiv = document.createElement("div");
		this.#footerDiv.className = "uh-planner-footer";
		this.#footerDiv.innerHTML = `<p class="summary" role="status"></p><div class="legend"></div>
			<p class="notes">Orientativo. Los períodos de lo que ya cursaste se estiman por la fecha del acta. No contempla la "Opción 2" de correlativas, y una "Cursada simultánea" se toma como materia previa. ${Button({text: "Reiniciar planificación", "data-action": "reset"})}</p>
			<p class="keyboard-help"><kbd>Flechas</kbd> moverse · <kbd>Enter</kbd> cambiar período · <kbd>Tab</kbd> opciones de la materia · <kbd>${/Mac|iPhone|iPad/.test(navigator.platform) ? "⌘Z" : "Ctrl+Z"}</kbd> deshacer</p>`;
		planDiv.after(this.#footerDiv);
		this.#footerDiv.querySelector("[data-action=reset]").addEventListener("click", () => this.#change(this.#plan.withoutPlan(), null, "Planificación reiniciada."));

		this.#toaster = new Toaster(this.#footerDiv, () => this.#undo());

		planDiv.addEventListener("click", e => {
			let yearButton = e.target.closest(".uh-year-column [data-year]");
			if (yearButton) return this.#toggleYear(yearButton.dataset.year);
			// In the place of an elective, clicking anywhere opens the list.
			let button = e.target.closest("[data-action]") || (e.target.closest("a, button") ? null : e.target.closest(".uh-elective-place")?.querySelector("[data-action=elective]"));
			let courseCode = button?.closest(".course")?.dataset.courseCode;
			if (!courseCode) return;
			if (button.dataset.action === "plan") this.#openPeriodPicker(courseCode, button);
			if (button.dataset.action === "elective") this.#openElectivePicker(courseCode, button);
		});
		this.#keyboard = createPlanKeyboard(planDiv, card => {
			let button = card.querySelector("[data-action=plan]");
			button ? this.#openPeriodPicker(card.dataset.courseCode, button) : this.#toaster.show("El período de esta materia no se cambia.");
		});
		enablePlanDragAndDrop(planDiv, () => this.#plan, (courseCode, moment) => this.#move(courseCode, moment));
		[planDiv, this.#toolbarDiv, this.#toaster.element].forEach(element => element.addEventListener("keydown", e => {
			if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.key.toLowerCase() !== "z" || !this.#previous) return;
			e.preventDefault();
			this.#undo();
		}));
	}

	#render() {
		let {planDiv, renderPlan, coursesHistory} = this.#options;
		let plan = this.#plan;
		let years = this.#getYearOptions();
		if (!years.some(option => option.value === this.#view)) this.#view = TODAY;
		let year = this.#view === TODAY ? undefined : Number(this.#view);
		let priorities = getPriorities(plan);
		let scrollLeft = planDiv.querySelector(".uh-year-board")?.scrollLeft;

		if (!this.#order) {
			// The order of the table today is the one we keep from now on. Places for electives go after the rest.
			renderPlan(plan.getCourses(), coursesHistory);
			this.#order = Array.from(planDiv.querySelectorAll(".course"), card => card.dataset.courseCode).filter(courseCode => !plan.getSlot(courseCode));
		}
		let history = coursesHistory;
		if (year !== undefined) history = this.#isByYear ? getHistoryBefore(plan, year) : getHistoryAt(plan, year);
		renderPlan(plan.getCourses(), history);
		decorateCourses(planDiv, plan, priorities, {year, isByYear: this.#isByYear});
		let slotCodes = plan.getMainCourses().map(course => course.courseCode).filter(courseCode => plan.getSlot(courseCode));
		sortCourses(planDiv, [...slotCodes, ...this.#order]);
		let hasCourses = !this.#isPendingOnly || keepPending(planDiv, plan);
		if (this.#isByYear && hasCourses) {
			arrangeByYear(planDiv, plan, {year, selectableYears: years.map(option => Number(option.value)).filter(year => year)});
			let board = planDiv.querySelector(".uh-year-board");
			scrollLeft === undefined ? scrollToCurrentYear(board, plan.getCurrentYear()) : board.scrollLeft = scrollLeft;
			if (year !== undefined) scrollToYear(board, year);
		}

		this.#toolbarDiv.innerHTML = `
			<div class="view">
				${SegmentedControl({name: "mode", label: "Organizar la tabla", options: [{value: "level", text: "Por nivel"}, {value: "year", text: "Por año"}], value: this.#isByYear ? "year" : "level"})}
				${Select({options: [{value: "all", text: "Plan completo"}, {value: "pending", text: "Solo lo pendiente"}], value: this.#isPendingOnly ? "pending" : "all", "aria-label": "Qué materias ver"})}
			</div>
			${YearStepper({options: years, value: this.#view})}
		`;
		this.#footerDiv.querySelector(".legend").innerHTML = PlanLegend({year, isByYear: this.#isByYear, isPast: year < plan.getCurrentYear(), priorities});
		let summary = PlanSummary({plan, year, isByYear: this.#isByYear});
		let summaryElement = this.#footerDiv.querySelector(".summary");
		if (this.#summary !== summary) summaryElement.innerHTML = this.#summary = summary; // So it is not read out loud again for nothing.
		let {planned, slots} = plan.saved;
		this.#footerDiv.querySelector("[data-action=reset]").hidden = !Object.keys(planned).length && !Object.keys(slots).length;
		let conflictsButton = this.#options.actionsDiv.querySelector("[data-action=conflicts]");
		let conflictsCount = plan.getConflicts().length;
		conflictsButton.hidden = !conflictsCount;
		conflictsButton.querySelector("span").textContent = `⚠ ${count(conflictsCount, "conflicto", "conflictos")}`;
		this.#keyboard.refresh();
	}

	// Today takes the place of the current year. In the board you choose the year to see what you could take,
	// so the past is out and there is always one more year than the ones you planned.
	#getYearOptions() {
		let years = this.#plan.getYears();
		let currentYear = this.#plan.getCurrentYear();
		if (this.#isByYear) years = Array.from({length: Math.max(...years) + 2 - currentYear}, (_, i) => currentYear + i);
		return years.map(year => year === this.#plan.getCurrentYear() ? {value: TODAY, text: "Hoy"} : {value: String(year), text: String(year)});
	}

	// Choosing the same year again goes back to today.
	#toggleYear(year) {
		this.#view = this.#view === year ? TODAY : year;
		this.#render();
		(this.#options.planDiv.querySelector(`.uh-year-column:not([hidden]) [data-year="${year}"]`) || this.#toolbarDiv.querySelector(".selected")).focus();
	}

	#onToolbarClick(e) {
		let segment = e.target.closest("[data-segment]");
		if (segment) {
			this.#isByYear = segment.dataset.value === "year";
			this.#render();
			this.#toolbarDiv.querySelector(`[data-segment][data-value="${segment.dataset.value}"]`).focus();
			return;
		}
		let button = e.target.closest("[data-year]");
		if (!button) return;
		this.#view = button.dataset.year;
		this.#render();
		let sameArrow = button.dataset.arrow && this.#toolbarDiv.querySelector(`[data-arrow="${button.dataset.arrow}"]:enabled`);
		(sameArrow || this.#toolbarDiv.querySelector(".selected")).focus();
	}

	// ----- Changes

	// Every change goes through here, so all of them are saved and can be undone.
	#change(plan, courseCode, message) {
		this.#previous = {plan: this.#plan, courseCode};
		this.#plan = plan;
		this.#save();
		this.#render();
		if (courseCode) this.#keyboard.focus(courseCode);
		this.#toaster.show(message, true);
	}

	#move(courseCode, moment) {
		let plan = this.#plan.withMoment(courseCode, moment);
		let owesFinalExam = plan.owesFinalExam(courseCode);
		let planned = plan.getPlanned(courseCode);
		let where = owesFinalExam ? "sin fecha" : "sin ubicar";
		if (planned) where = getMomentLabel(planned);
		let note = getConflictText(plan, courseCode);
		if (!note && planned?.period === FEBRUARY && !owesFinalExam) note = "Necesitás haberte preinscripto a la escuela de verano.";
		this.#change(plan, courseCode, `${owesFinalExam ? "Final de " : ""}${plan.getName(courseCode)}: ${where}. ${note}`);
	}

	#undo() {
		if (!this.#previous) return;
		let {plan, courseCode} = this.#previous;
		this.#previous = null;
		this.#plan = plan;
		this.#save();
		this.#render();
		if (courseCode) this.#keyboard.focus(courseCode);
		this.#toaster.show("Cambio deshecho.");
	}

	// ----- Windows

	#openPeriodPicker(courseCode, anchor) {
		openPeriodPicker({plan: this.#plan, courseCode, container: this.#footerDiv, anchor, onChoose: (moment, isStayingOpen) => {
			this.#move(courseCode, moment);
			// With the keyboard you can go on to the next year.
			let button = isStayingOpen && this.#keyboard.focus(courseCode)?.querySelector("[data-action=plan]");
			if (button) this.#openPeriodPicker(courseCode, button);
		}});
	}

	#openElectivePicker(courseCode, anchor) {
		let slot = this.#plan.getSlot(courseCode);
		openElectivePicker({plan: this.#plan, courseCode, container: this.#footerDiv, anchor, onChoose: electiveCode => {
			let plan = this.#plan.withElective(slot.id, electiveCode);
			this.#change(plan, electiveCode || slot.id, electiveCode ? `Electiva: ${plan.getName(electiveCode)}.` : "Electiva sin definir.");
		}});
	}

	#showNextConflict() {
		let conflicts = this.#plan.getConflicts();
		let courseCode = conflicts[this.#conflictIndex++ % conflicts.length];
		this.#keyboard.focus(courseCode)?.scrollIntoView({block: "center", inline: "center"});
		this.#toaster.show(`${this.#plan.getName(courseCode)}: ${getConflictText(this.#plan, courseCode)}`);
	}

	// Reads the history again and tells what changed. It never moves nor deletes what you planned.
	#sync(button) {
		button.disabled = true;
		return this.#options.runAsync("CoursePlannerSync", async () => {
			try {
				let coursesHistory = await this.#options.fetchCoursesHistory();
				let lastSyncText = new Date(this.#synced.date).toLocaleDateString("es-AR");
				this.#options.coursesHistory = coursesHistory;
				this.#plan = this.#plan.withHistory(coursesHistory);
				this.#previous = null; // The old plan has the old history.
				let news = getNews(this.#plan, this.#synced.statuses).map(change => getNewsText(this.#plan, change));
				this.#synced = this.#getSyncedNow();
				this.#save();
				this.#render();
				openPopover({
					container: this.#footerDiv,
					label: "Historia académica sincronizada",
					html: SyncSummary({
						news,
						conflicts: this.#plan.getConflicts().map(courseCode => `${this.#plan.getName(courseCode)}. ${getConflictText(this.#plan, courseCode)}`),
						lastSyncText,
					}),
					onClick: (e, popover) => e.target.closest("[data-action=close]") && popover.close(),
				});
			} catch (e) {
				this.#toaster.show("No se pudo leer la historia académica. Probá de nuevo en un rato.");
				throw e;
			} finally {
				button.disabled = false;
			}
		});
	}
}
