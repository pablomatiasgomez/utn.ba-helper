// Starts at the current year. If there are final exams without a date before that, it shows them too when they fit.
export function scrollToCurrentYear(board, currentYear) {
	let columns = Array.from(board.querySelectorAll(".uh-year-column:not([hidden])"));
	let current = columns.find(column => Number(column.dataset.calendarYear) >= currentYear);
	if (!current) return;
	let left = current.offsetLeft;
	let stub = board.querySelector(".uh-final-exam.stub")?.closest(".uh-year-column");
	let next = columns[columns.indexOf(current) + 1] || current;
	if (stub && stub.offsetLeft < left) left = Math.min(left, Math.max(stub.offsetLeft, next.offsetLeft + next.offsetWidth - board.clientWidth));
	board.scrollLeft = left;
}

// Moves the board only if the chosen year is out of sight.
export function scrollToYear(board, year) {
	let column = board.querySelector(`[data-calendar-year="${year}"]`);
	let hiddenRight = column.offsetLeft + column.offsetWidth - board.clientWidth;
	board.scrollLeft = Math.min(Math.max(board.scrollLeft, hiddenRight), column.offsetLeft);
}

// Some people ask their computer for less movement.
export function getScrollBehavior() {
	return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
}

// Moves the page until you see the whole board. If it is taller than the screen, at least you see the years on top.
export function scrollToBoard(board) {
	let isTaller = board.getBoundingClientRect().height > window.innerHeight;
	board.scrollIntoView({block: isTaller ? "start" : "nearest", inline: "nearest", behavior: getScrollBehavior()});
}
