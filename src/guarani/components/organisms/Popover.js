import './Popover.css';

const WIDTH = 300;
const MARGIN = 8;

// A small window next to the thing you clicked. It uses the browser dialog, so the focus and the escape key already work.
// Without an anchor it goes in the middle of the screen.
export function openPopover({container, anchor, label, html, onClick, onChange}) {
	let dialog = document.createElement("dialog");
	dialog.className = "uh-popover";
	dialog.setAttribute("aria-label", label);

	let place = () => {
		if (!anchor) return;
		let rect = anchor.getBoundingClientRect();
		let height = dialog.offsetHeight;
		let fitsBelow = rect.bottom + 6 + height <= window.innerHeight - MARGIN;
		let top = fitsBelow ? rect.bottom + 6 : Math.min(rect.top - height - 6, window.innerHeight - height - MARGIN);
		dialog.style.margin = "0";
		dialog.style.left = `${Math.max(MARGIN, Math.min(window.innerWidth - WIDTH - MARGIN, rect.right - WIDTH))}px`;
		dialog.style.top = `${Math.max(MARGIN, top)}px`;
	};
	let close = () => {
		dialog.close();
		dialog.remove();
	};
	// It goes with its course while you scroll, and closes when the course is out of sight.
	let follow = e => {
		if (!anchor || dialog.contains(e.target)) return;
		let rect = anchor.getBoundingClientRect();
		let board = anchor.closest(".uh-plan-table, .uh-year-board")?.getBoundingClientRect() || {left: 0, right: window.innerWidth};
		let isVisible = rect.bottom > 0 && rect.top < window.innerHeight && rect.right > board.left && rect.left < board.right;
		isVisible ? place() : close();
	};
	let popover = {
		close,
		setHtml: html => {
			dialog.innerHTML = html;
			place();
		},
		// Focuses the first selector that is there.
		focus: (...selectors) => selectors.map(selector => dialog.querySelector(selector)).find(element => !!element)?.focus({preventScroll: true}),
	};

	dialog.addEventListener("click", e => {
		if (e.target === dialog) return close(); // The dialog has no padding, so this is a click outside.
		onClick?.(e, popover);
	});
	dialog.addEventListener("change", e => onChange?.(e, popover));
	dialog.addEventListener("toggle", place, true); // Opening the details changes the height.
	dialog.addEventListener("close", () => {
		window.removeEventListener("scroll", follow, true);
		window.removeEventListener("resize", close);
		dialog.remove();
	});
	dialog.innerHTML = html;
	container.appendChild(dialog);
	dialog.showModal();
	place();
	window.addEventListener("scroll", follow, true);
	window.addEventListener("resize", close);
	return popover;
}
