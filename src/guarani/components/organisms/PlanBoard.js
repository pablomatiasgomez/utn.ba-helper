import './PlanBoard.css';

import {FinalExamCard} from '../molecules/FinalExamCard.js';
import {COLUMN_GAP, COLUMN_WIDTH, YearColumn} from '../molecules/YearColumn.js';
import {ANNUAL, FEBRUARY, FIRST, SECOND, getCalendarYear, getMomentLabel} from '../../plan/Moment.js';
import {getConflictText} from '../planTexts.js';

const PERIOD_ORDER = [FEBRUARY, ANNUAL, FIRST, SECOND];

const toElement = html => {
	let template = document.createElement("template");
	template.innerHTML = html.trim();
	return template.content.firstElementChild;
};

// The tile of a final exam. It belongs to its course, so if something marked the course it is marked too.
function createFinalExamCard({plan, card, courseCode, moment, selectedYear, isPassed, isStub}) {
	let isDoneByThen = !!moment && getCalendarYear(moment) < selectedYear && !plan.getConflict(courseCode);
	let conflict = isPassed ? "" : getConflictText(plan, courseCode);
	let courseName = plan.getName(courseCode);
	let periodText = moment ? getMomentLabel(moment) : "Sin período";
	let element = toElement(FinalExamCard({
		courseCode,
		courseName,
		isStub,
		isPassed: isPassed || isDoneByThen,
		isEditable: !isPassed,
		conflict,
		periodText,
		description: [`Final de ${courseName}`, isPassed ? "Aprobado" : "Pendiente", periodText, conflict].filter(text => !!text).join(". "),
	}));
	element.classList.add(...Array.from(card.classList).filter(className => !["hidden", "has-stub"].includes(className)));
	return element;
}

// Tells in which moment each tile goes, and which ones do not have a moment yet.
function placeCards(plan, cards, selectedYear) {
	let entries = [];
	let unplanned = [];
	let mainCodes = plan.getMainCourses().map(course => course.courseCode);
	plan.getCourses().forEach(({courseCode}, order) => {
		let card = cards.get(courseCode);
		if (!card) return; // It was left out of what you are looking at.
		let taken = plan.getTaken(courseCode);
		let passed = plan.getPassed(courseCode);
		let planned = plan.getPlanned(courseCode);
		let add = (moment, ...elements) => entries.push({moment, order, elements});
		let createFinalExam = (moment, state) => createFinalExamCard({plan, card, courseCode, moment, selectedYear, ...state});
		if (taken) {
			let stub = !passed && !planned ? createFinalExam(null, {isStub: true}) : null;
			if (stub) card.classList.add("has-stub");
			add(taken, card, ...(stub ? [stub] : []));
			if (passed && passed !== taken) add(passed, createFinalExam(passed, {isPassed: true}));
			if (planned) add(planned, createFinalExam(planned, {}));
		} else if (planned) {
			add(planned, card);
		} else if (mainCodes.includes(courseCode)) {
			unplanned.push(card);
		}
	});
	return {entries, unplanned};
}

// Takes the cards out of the levels and puts them in a column per year.
// Empty years are there but hidden, they show up when you drag something next to them or when you choose them.
export function arrangeByYear(planDiv, plan, {year: selectedYear, selectableYears}) {
	let cards = new Map(Array.from(planDiv.querySelectorAll(".course[data-course-code]"), card => [card.dataset.courseCode, card]));
	let {entries, unplanned} = placeCards(plan, cards, selectedYear);

	let futureYears = plan.getFutureYears();
	let firstYear = Math.min(...entries.map(({moment}) => getCalendarYear(moment)), futureYears[0]);
	let years = Array.from({length: futureYears.at(-1) - firstYear + 1}, (_, i) => firstYear + i);
	let getEntries = year => entries
		.filter(({moment}) => getCalendarYear(moment) === year)
		.sort((a, b) => PERIOD_ORDER.indexOf(a.moment.period) - PERIOD_ORDER.indexOf(b.moment.period) || a.order - b.order);
	let isShown = year => getEntries(year).length > 0 || year === selectedYear;
	let visibleCount = years.filter(isShown).length;
	planDiv.innerHTML = `
		<div class="uh-year-board">
			<div class="plan-tracking uh-years" style="grid-template-columns:repeat(${visibleCount},minmax(${COLUMN_WIDTH}px,1fr));min-width:${visibleCount * (COLUMN_WIDTH + COLUMN_GAP) - COLUMN_GAP}px">${years.map(year => YearColumn({year, isCurrent: year === plan.getCurrentYear(), isEmpty: !isShown(year), isSelectable: selectableYears.includes(year), isSelected: year === selectedYear})).join("")}</div>
		</div>
		<div class="plan-tracking uh-tray">
			<span class="text">Sin ubicar</span>
			<div class="courses"></div>
		</div>
	`;
	years.forEach((year, i) => planDiv.querySelectorAll(".uh-year-column .courses")[i].append(...getEntries(year).flatMap(({elements}) => elements)));
	planDiv.querySelector(".uh-tray .courses").append(...unplanned);
	planDiv.querySelectorAll("[data-action=plan]").forEach(button => {
		button.closest(".course").draggable = true;
	});
}
