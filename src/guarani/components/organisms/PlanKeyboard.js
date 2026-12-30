const FOCUSABLE = "a, button, [tabindex]";

// Lets you walk the plan with the arrows. The whole table is a single tab stop, and tab goes through the options of the course you are in.
// Call refresh every time the cards change. onEnter gets the card where you pressed enter.
export function createPlanKeyboard(planDiv, onEnter) {
	let activeCode;
	let getCards = root => Array.from(root.querySelectorAll(".course[data-course-code]:not(.hidden)")).filter(card => !card.closest("[hidden]"));
	let getZone = card => card.closest(".plan-tracking");
	let isEditable = card => !!card.querySelector("[data-action=plan]");
	let setReachable = (card, isReachable) => {
		card.tabIndex = isReachable ? 0 : -1;
		card.querySelectorAll(FOCUSABLE).forEach(element => {
			// Some parts of the card already decide where tab goes, so we put back what they had.
			if (element.dataset.tabindex === undefined) element.dataset.tabindex = element.getAttribute("tabindex") ?? "0";
			element.tabIndex = isReachable ? Number(element.dataset.tabindex) : -1;
		});
	};
	let activate = card => {
		getCards(getZone(card)).forEach(other => setReachable(other, other === card));
		activeCode = card.dataset.courseCode;
	};
	let getNext = (card, key) => {
		let zone = getZone(card);
		let columns = Array.from(zone.querySelectorAll("td, .uh-year-column")).map(getCards).filter(cards => cards.length);
		if (!columns.length) { // The tray is just a list.
			let cards = getCards(zone);
			let index = {Home: 0, End: cards.length - 1}[key] ?? cards.indexOf(card) + (["ArrowDown", "ArrowRight"].includes(key) ? 1 : -1);
			return cards[index];
		}
		let columnIndex = columns.findIndex(cards => cards.includes(card));
		let cards = columns[columnIndex];
		if (key === "Home") return cards[0];
		if (key === "End") return cards.at(-1);
		if (key === "ArrowDown") return cards[cards.indexOf(card) + 1];
		if (key === "ArrowUp") return cards[cards.indexOf(card) - 1];
		let getDistance = other => Math.abs(other.getBoundingClientRect().top - card.getBoundingClientRect().top);
		return columns[columnIndex + (key === "ArrowRight" ? 1 : -1)]?.reduce((a, b) => getDistance(b) < getDistance(a) ? b : a);
	};

	planDiv.addEventListener("focusin", e => {
		let card = e.target.closest(".course[data-course-code]");
		if (card && card.tabIndex !== 0) activate(card);
	});
	planDiv.addEventListener("click", e => {
		if (e.target.closest(".show-electives")) refresh();
	});
	planDiv.addEventListener("keydown", e => {
		let card = e.target.closest(".course[data-course-code]");
		if (!card || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
		if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) {
			e.preventDefault();
			getNext(card, e.key)?.focus();
		} else if (e.key === "Escape") {
			card.focus();
		} else if ((e.key === "Enter" || e.key === " ") && e.target === card) {
			e.preventDefault();
			onEnter(card);
		}
	});

	function refresh() {
		new Set(getCards(planDiv).map(getZone)).forEach(zone => {
			let cards = getCards(zone);
			let sameCourse = cards.filter(card => card.dataset.courseCode === activeCode);
			let active = sameCourse.find(isEditable) || sameCourse[0] || cards[0];
			cards.forEach(card => setReachable(card, card === active));
		});
	}

	return {
		refresh,
		focus: courseCode => {
			let cards = getCards(planDiv).filter(card => card.dataset.courseCode === courseCode);
			let card = cards.find(isEditable) || cards[0];
			card?.focus({preventScroll: true});
			card?.scrollIntoView({block: "nearest", inline: "nearest"});
			return card;
		},
	};
}
