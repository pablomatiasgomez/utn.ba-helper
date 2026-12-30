import {isSameMoment, parseMoment} from '../../plan/Moment.js';
import {COLUMN_GAP, COLUMN_WIDTH} from '../molecules/YearColumn.js';
import {getScrollBehavior, scrollToBoard} from './boardScroll.js';

const COLUMN_HEADER_HEIGHT = 40;
const BOARD_PADDING = 6; // Above the years.
const EDGE = 7; // The space around the cards inside the board.

// Lets you drag a course to another year. The periods show up on the year you are over, and the empty years next to it appear.
// getPlan gives the current plan, and onDrop gets the course and the moment, or null to take it out.
export function enablePlanDragAndDrop(planDiv, getPlan, onDrop) {
	let draggedCode = null;
	let hoveredColumn = null;
	let initialBoard = null;

	let getBoard = () => planDiv.querySelector(".uh-year-board");
	let getYears = () => getBoard().querySelector(".uh-years");
	let scrollBoard = left => getBoard().scrollBy({left, behavior: getScrollBehavior()});
	let getTray = () => planDiv.querySelector(".uh-tray");
	let clear = (...classNames) => classNames.forEach(className => planDiv.querySelectorAll(`.${className}`).forEach(element => element.classList.remove(className)));
	let canBeRemoved = () => getPlan().canUnplan(draggedCode);
	let getTarget = e => {
		// The zones may have just appeared under the mouse, so the target can be old.
		let element = document.elementFromPoint(e.clientX, e.clientY) || e.target;
		let zone = element.closest(".drop-zone:not(.unavailable)");
		return zone || (canBeRemoved() ? element.closest(".uh-tray") : null);
	};

	// Makes room for the years that just appeared. The columns keep their width, so nothing gets squeezed.
	let resize = width => {
		let years = getYears();
		let count = years.querySelectorAll(".uh-year-column:not([hidden])").length;
		years.style.cssText = `grid-template-columns:repeat(${count},${width}px);width:${count * (width + COLUMN_GAP) - COLUMN_GAP}px`;
	};
	let show = column => {
		if (!column?.hidden || column.classList.contains("unavailable")) return false;
		column.hidden = false;
		return true;
	};

	// Shows the empty years next to this one, without moving what is under the mouse.
	let showNeighbors = (column, mouseX) => {
		if (column === hoveredColumn) return;
		let isGoingBack = !!hoveredColumn && Number(column.dataset.calendarYear) < Number(hoveredColumn.dataset.calendarYear);
		hoveredColumn = column;
		let board = getBoard();
		let width = column.offsetWidth;
		let previous = column.previousElementSibling;
		let next = column.nextElementSibling;
		let isPreviousNew = show(previous);
		let isNextNew = show(next);
		if (isPreviousNew || isNextNew) {
			resize(width);
			if (isPreviousNew) board.scrollLeft += width + COLUMN_GAP;
		}
		// If the year that follows in that direction is out of sight we scroll just enough to show it, but the mouse stays in the same column.
		let getEdge = neighbor => (neighbor && !neighbor.hidden ? neighbor : column).getBoundingClientRect();
		let boardRect = board.getBoundingClientRect();
		let columnRect = column.getBoundingClientRect();
		let hiddenRight = getEdge(next).right + EDGE - boardRect.right;
		let hiddenLeft = boardRect.left + EDGE - getEdge(previous).left;
		let left = 0;
		if (!isGoingBack && hiddenRight > 0) left = Math.max(0, Math.min(hiddenRight, columnRect.right - mouseX - 12));
		else if (isGoingBack && hiddenLeft > 0) left = -Math.max(0, Math.min(hiddenLeft, mouseX - columnRect.left - 12));
		if (left) scrollBoard(left);
	};

	// If none of the years on the board works for this course, the first one that does shows up right away.
	let showFirstOption = () => {
		let columns = Array.from(getYears().children);
		let options = columns.filter(column => !column.classList.contains("unavailable"));
		if (!options.length || options.some(column => !column.hidden)) return;
		let width = columns.find(column => !column.hidden)?.offsetWidth || COLUMN_WIDTH;
		show(options[0]);
		resize(width);
		let hiddenRight = options[0].getBoundingClientRect().right + EDGE - getBoard().getBoundingClientRect().right;
		if (hiddenRight > 0) scrollBoard(hiddenRight);
	};

	let finish = () => {
		if (!draggedCode) return;
		draggedCode = null;
		hoveredColumn = null;
		clear("dragging", "hovered", "over", "unavailable", "missing");
		if (!getBoard()) return;
		planDiv.querySelectorAll(".uh-year-column.empty").forEach(column => {
			column.hidden = true;
		});
		if (initialBoard) {
			getYears().style.cssText = initialBoard.style;
			getBoard().scrollTo({left: initialBoard.scrollLeft, behavior: "instant"});
			initialBoard = null;
		}
		getTray().classList.remove("open");
		getTray().querySelector(".text").textContent = "Sin ubicar";
	};

	planDiv.addEventListener("dragstart", e => {
		let card = e.target.closest?.(".course[draggable=true]");
		if (!card) return;
		draggedCode = card.dataset.courseCode;
		e.dataTransfer.effectAllowed = "move";
		e.dataTransfer.setData("text/plain", getPlan().getName(draggedCode));
		// The browser takes the picture of the card right after this, so the changes have to wait.
		setTimeout(() => {
			if (!draggedCode) return;
			let plan = getPlan();
			card.classList.add("dragging");
			planDiv.querySelectorAll(".uh-year-column").forEach(column => {
				let options = plan.getOptions(draggedCode, Number(column.dataset.calendarYear));
				column.classList.toggle("unavailable", !options.length);
				column.querySelectorAll(".drop-zone").forEach(zone => {
					let moment = parseMoment(zone.dataset.moment);
					let isAvailable = options.some(option => option.period === moment.period);
					let isMissing = isAvailable && plan.getMissing(draggedCode, moment).length > 0;
					zone.classList.toggle("unavailable", !isAvailable);
					zone.classList.toggle("missing", isMissing);
					zone.querySelector("small").textContent = isMissing ? "faltan correlativas" : "";
				});
			});
			initialBoard = {style: getYears().style.cssText, scrollLeft: getBoard().scrollLeft};
			showFirstOption();
			if (card.closest(".uh-tray")) scrollToBoard(getBoard()); // The tray is below, and the years may be out of sight.
			if (!canBeRemoved()) return;
			getTray().classList.add("open");
			getTray().querySelector(".text").textContent = plan.owesFinalExam(draggedCode) ? "Soltá acá para volver a unir el final con su cursada" : "Soltá acá para quitarla del plan";
		});
	});

	planDiv.addEventListener("dragover", e => {
		if (!draggedCode) return;
		clear("hovered", "over");
		let column = e.target.closest(".uh-year-column");
		// A year that is over can still have a free one next to it.
		if (column) showNeighbors(column, e.clientX);
		if (column && !column.classList.contains("unavailable")) {
			column.classList.add("hovered");
			// The zones cover only the part of the column that is on the screen, below the year.
			let rect = column.getBoundingClientRect();
			let zones = column.querySelector(".drop-zones");
			let top = COLUMN_HEADER_HEIGHT + Math.max(0, BOARD_PADDING - rect.top);
			zones.style.top = `${top}px`;
			zones.style.height = `${Math.max(160, Math.min(rect.height, window.innerHeight - 8 - rect.top) - top)}px`;
		}
		let target = getTarget(e);
		if (!target) return;
		e.preventDefault();
		e.dataTransfer.dropEffect = "move";
		target.classList.add("over");
	});

	planDiv.addEventListener("drop", e => {
		let target = draggedCode && getTarget(e);
		if (!target) return;
		e.preventDefault();
		let courseCode = draggedCode;
		finish();
		let moment = target.dataset.moment ? parseMoment(target.dataset.moment) : null;
		if (!isSameMoment(moment, getPlan().getPlanned(courseCode))) onDrop(courseCode, moment);
	});
	planDiv.addEventListener("dragend", finish);
}
