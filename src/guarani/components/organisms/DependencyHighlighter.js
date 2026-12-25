import './DependencyHighlighter.css';

const listening = new WeakSet();

// Lights up a course while you point at its nickname, and fades the rest. A click takes you there.
// It listens on the whole container, so courses drawn later work too, and asking twice for the same one is fine.
export function highlightDependencies(container) {
	if (listening.has(container)) return;
	listening.add(container);
	let getCourseElements = courseCode => Array.from(container.querySelectorAll(".course:not(.hidden)"))
		.filter(element => element.dataset.courseCode === courseCode);

	let highlight = codeElement => {
		container.classList.remove("highlighting-dependency");
		container.querySelectorAll(".dependency-target, .dependency-source").forEach(element => element.classList.remove("dependency-target", "dependency-source"));
		if (!codeElement) return;
		let targets = getCourseElements(codeElement.dataset.dependencyCode);
		if (!targets.length) return; // E.g. an elective that is hidden, or a course that is not part of the plan.
		container.classList.add("highlighting-dependency");
		targets.forEach(element => element.classList.add("dependency-target"));
		codeElement.closest(".course")?.classList.add("dependency-source");
	};
	let getCodeElement = target => target?.closest?.(".uh-dependency-code");
	let highlightFocused = () => highlight(container.contains(document.activeElement) && getCodeElement(document.activeElement));

	container.addEventListener("mouseover", e => {
		let codeElement = getCodeElement(e.target);
		codeElement ? highlight(codeElement) : highlightFocused();
	});
	container.addEventListener("mouseleave", highlightFocused);
	container.addEventListener("focusin", e => highlight(getCodeElement(e.target)));
	container.addEventListener("focusout", () => highlight(null));

	container.addEventListener("click", e => {
		let codeElement = getCodeElement(e.target);
		if (!codeElement) return;
		let [target] = getCourseElements(codeElement.dataset.dependencyCode);
		target?.scrollIntoView({block: "nearest", inline: "nearest", behavior: "smooth"});
		if (e.detail === 0 && target?.hasAttribute("tabindex")) target.focus({preventScroll: true}); // With the keyboard, the focus goes too.
		highlight(codeElement); // Touch screens have no hover, and Safari does not focus the buttons on click.
	});

	// It goes before the rest of the page, which can also use the arrows to move between courses.
	container.addEventListener("keydown", e => {
		let codeElement = getCodeElement(e.target);
		if (!codeElement) return;
		if (e.key === "Escape") return highlight(null);
		let offset = {ArrowLeft: -1, ArrowRight: 1}[e.key];
		if (!offset) return;
		e.preventDefault();
		let codeElements = Array.from(codeElement.closest(".uh-dependency-list, .uh-degree-summary").querySelectorAll(".uh-dependency-code"));
		let next = codeElements[codeElements.indexOf(codeElement) + offset];
		if (!next) return;
		codeElement.tabIndex = -1;
		next.tabIndex = 0;
		next.focus();
	}, true);
}
