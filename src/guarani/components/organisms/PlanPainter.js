import {PeriodTag} from '../atoms/PeriodTag.js';
import {ELECTIVE_HOURS} from '../../plan/CourseOfferings.js';
import {getEnd, getEndOfYear, getMomentLabel} from '../../plan/Moment.js';
import {escapeHtml} from '../../Html.js';
import {getConflictText} from '../planTexts.js';

const CONFLICT = {status: "Conflicto", backgroundColor: "#b3211c", color: "#ffffff"};
const IN_YEAR = {status: "Planificada", backgroundColor: "#ff8c42", color: "#000000"};
const AVAILABLE = {status: "Puede cursar", backgroundColor: "#5555bb", color: "#ffffff"};
const BLOCKED = {status: "Bloqueada", backgroundColor: "#7e7e7e", color: "#000000"};

function paint(card, {status, backgroundColor, color}) {
	card.style.backgroundColor = backgroundColor;
	card.style.color = color;
	card.querySelector(".status").textContent = status;
}

// The little button or text with the period of a course.
function getPeriodTagHtml(plan, courseCode, {year, isByYear}) {
	let taken = plan.getTaken(courseCode);
	let planned = plan.getPlanned(courseCode);
	let name = plan.getName(courseCode);
	let owesFinalExam = plan.owesFinalExam(courseCode);
	let isPast = year !== undefined && year < plan.getCurrentYear();

	if (plan.canPlan(courseCode) && !isPast && !(isByYear && taken)) {
		let conflict = getConflictText(plan, courseCode);
		let text = planned ? getMomentLabel(planned) : "+";
		return PeriodTag({
			text: owesFinalExam ? (planned ? `Final ${text}` : "+ final") : text,
			isEditable: true,
			isConflict: !!conflict,
			isCurrent: !!planned && planned.year === year,
			title: conflict || (owesFinalExam ? "Elegir cuándo rendir el final" : "Elegir cuándo cursarla"),
			"data-action": "plan",
			"aria-label": planned ? `${owesFinalExam ? "Final: " : ""}${text}, cambiar` : `Planificar ${owesFinalExam ? "el final de " : ""}${name}`,
		});
	}
	let moments = [plan.getPassed(courseCode), taken].filter(moment => moment && (!isPast || getEnd(moment) <= getEndOfYear(year)));
	let moment = isByYear ? taken : moments[0];
	return moment ? PeriodTag({text: getMomentLabel(moment), isCurrent: moment.year === year}) : "";
}

// If another part of the page shows what the course asks for, here we cross out what your plan already covers.
function markMissing(card, missingCodes) {
	card.querySelectorAll("[data-dependency-code]").forEach(element => {
		let isMet = !missingCodes.includes(element.dataset.dependencyCode);
		element.classList.toggle("met", isMet);
		element.setAttribute("aria-label", element.getAttribute("aria-label").replace(/(cumplida|pendiente)$/, isMet ? "cumplida" : "pendiente"));
	});
}

function paintConflict(card, plan, courseCode) {
	paint(card, CONFLICT);
	markMissing(card, plan.getMissing(courseCode, plan.getPlanned(courseCode)).map(dependency => dependency.courseCode));
}

// When you choose a year in the board, the colors tell what you could take in that year.
function paintAvailability(card, plan, courseCode, year) {
	let isPlannedThere = plan.isPlannedIn(courseCode, year);
	let choice = plan.getChoiceIn(courseCode, year);
	let isAvailable = choice?.missing.length === 0;
	if (!plan.getTaken(courseCode) && plan.getConflict(courseCode) && (isPlannedThere || !isAvailable)) return paintConflict(card, plan, courseCode);
	if (isPlannedThere) paint(card, IN_YEAR);
	else if (isAvailable) paint(card, AVAILABLE);
	else if (choice) paint(card, BLOCKED);
	if (isPlannedThere || choice) markMissing(card, isPlannedThere ? [] : choice.missing.map(dependency => dependency.courseCode));
}

// In the table by level, the chosen year shows what you take that year in orange. The rest is already drawn.
function paintEndOfYear(card, plan, courseCode, year) {
	if (plan.isInConflictAt(courseCode, year)) return paintConflict(card, plan, courseCode);
	if (!plan.isTakenIn(courseCode, year)) return;
	let status = plan.isInProgress(courseCode) ? "Cursando" : "Planificada";
	if (plan.getTaken(courseCode)) {
		let passed = plan.getPassed(courseCode);
		status = passed && getEnd(passed) <= getEndOfYear(year) ? "Cursada" : "Cursada, falta el final";
	}
	paint(card, {...IN_YEAR, status});
}

function paintCourse(card, plan, courseCode, {year, isByYear}) {
	if (year !== undefined) return isByYear ? paintAvailability(card, plan, courseCode, year) : paintEndOfYear(card, plan, courseCode, year);
	if (isByYear && !plan.getTaken(courseCode) && plan.getConflict(courseCode)) paintConflict(card, plan, courseCode);
}

// The place of an elective, with the button to choose it.
function decorateElective(card, plan, courseCode) {
	let isChosen = !!plan.getSlot(courseCode).courseCode;
	let title = card.querySelector(".text-medium");
	let link = isChosen ? title.querySelector("a") : null;
	card.classList.remove("hidden");
	card.classList.add("uh-elective-place");
	card.querySelector(".label").textContent = `${ELECTIVE_HOURS} h ·`;
	title.innerHTML = `<button type="button" class="uh-elective${isChosen ? "" : " empty"}" data-action="elective">${escapeHtml(isChosen ? plan.getName(courseCode) : "Elegir electiva")} <span aria-hidden="true">▾</span></button>`;
	if (link) title.appendChild(link);
}

// It stays hidden until you plan it, or until someone looks at the degree that asks for it.
function decorateOptional(card, plan, courseCode) {
	let planned = plan.getPlanned(courseCode);
	card.classList.toggle("hidden", !planned);
	if (!planned) card.dataset.onlyRequired = "";
	card.querySelector(".text-medium").textContent = plan.getName(courseCode);
	card.querySelector(".text-medium").insertAdjacentHTML("afterend", `<div class="uh-only-for">Solo para el título intermedio</div>`);
}

// Tells everything about the course to whoever can not see the colors.
function describe(card, plan, courseCode, {isPast, isPriority}) {
	let planned = isPast ? null : plan.getPlanned(courseCode);
	card.setAttribute("role", "group");
	card.setAttribute("aria-label", [
		plan.getName(courseCode),
		card.querySelector(".status").textContent,
		planned ? `${plan.owesFinalExam(courseCode) ? "Final " : ""}${getMomentLabel(planned)}` : "",
		isPriority ? "Prioritaria" : "",
		isPast ? "" : getConflictText(plan, courseCode),
	].filter(text => !!text).join(". "));
}

// Adds the planning on top of the cards that the plan table already drew: period, star, electives and colors.
// The view is {year, isByYear}. Without a year it is how you are today.
export function decorateCourses(planDiv, plan, priorities, view) {
	let isPast = view.year !== undefined && view.year < plan.getCurrentYear();
	planDiv.querySelectorAll(".course[data-course-code]").forEach(card => {
		let courseCode = card.dataset.courseCode;
		let delayedYear = isPast ? null : priorities.delays.get(courseCode);
		paintCourse(card, plan, courseCode, view);
		if (plan.getSlot(courseCode)) decorateElective(card, plan, courseCode);
		else if (plan.getPlanned(courseCode)) card.classList.remove("hidden");
		if (plan.isOptional(courseCode)) decorateOptional(card, plan, courseCode);
		describe(card, plan, courseCode, {isPast, isPriority: !!delayedYear});
		if (delayedYear) card.querySelector(".status").insertAdjacentHTML("beforeend", ` <span class="star" title="Prioritaria: si la desaprobás, el egreso pasa de ${priorities.endYear} a ${delayedYear}">★</span>`);
		card.querySelector(".top").insertAdjacentHTML("beforeend", getPeriodTagHtml(plan, courseCode, view));
	});
}

// Keeps the courses always in the same place, so they do not jump when you change the year.
// Electives with a place go first, and the ones that are hidden go last.
export function sortCourses(planDiv, order) {
	planDiv.querySelectorAll("td").forEach(column => {
		let getPosition = card => order.indexOf(card.dataset.courseCode);
		let cards = Array.from(column.querySelectorAll(".course")).sort((a, b) => getPosition(a) - getPosition(b));
		let divider = column.querySelector("hr");
		let isElective = card => divider && !!(divider.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING);
		let electives = cards.filter(isElective);
		column.prepend(...cards.filter(card => !electives.includes(card)));
		let showElectives = column.querySelector(".show-electives");
		column.append(...electives.filter(card => !card.classList.contains("hidden")));
		if (showElectives) electives.some(card => card.classList.contains("hidden")) ? column.append(showElectives) : showElectives.remove();
		column.append(...electives.filter(card => card.classList.contains("hidden")));
	});
}
