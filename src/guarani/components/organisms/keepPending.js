// Takes out of the plan table what you already passed, and the levels that end up with nothing to show.
// It always counts from today, so looking at another year does not hide what you planned.
// Returns whether there is something left.
export function keepPending(planDiv, plan) {
	planDiv.querySelectorAll(".course[data-course-code]").forEach(card => {
		if (plan.getPassed(card.dataset.courseCode)) card.remove();
	});
	planDiv.querySelectorAll("td").forEach(column => {
		let divider = column.querySelector("hr");
		if (divider && !column.querySelector("hr ~ .course, hr ~ .show-electives")) {
			divider.nextElementSibling.remove(); // The title of the electives.
			divider.remove();
		}
		if (column.querySelector(".course:not(.hidden), .course[data-only-required]")) return;
		column.closest("table").querySelectorAll("th")[column.cellIndex].remove();
		column.remove();
	});
	if (planDiv.querySelector(".course:not(.hidden)")) return true;
	planDiv.innerHTML = `<p class="uh-nothing-pending">No queda nada pendiente.</p>`;
	return false;
}
