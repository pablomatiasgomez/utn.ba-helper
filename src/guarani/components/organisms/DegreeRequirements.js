import './DegreeRequirements.css';

import {DEGREE_REQUIREMENTS} from '../../plan/DegreeRequirementsData.js';
import {checkDegreeRequirement} from '../../plan/DegreeProgress.js';
import {findPlanId} from '../../plan/PlanIds.js';
import {Select} from '../atoms/Select.js';
import {DegreeSummary} from '../molecules/DegreeSummary.js';
import {highlightDependencies} from './DependencyHighlighter.js';

// The menu to pick a degree or certification. It lights up its courses in the plan table.
// Plans without data do not show anything.
export class DegreeRequirements {
	#toolbarDiv;
	#planDiv;
	#planCode;
	#requirements = null;
	#summaryDiv;
	#planCourses;
	#passedCourseCodes;
	#year;
	#selectedId = "";

	constructor(toolbarDiv, planDiv, planCode) {
		this.#toolbarDiv = toolbarDiv;
		this.#planDiv = planDiv;
		this.#planCode = planCode;
	}

	// The first time we know the courses, so we can tell which plan it is.
	#init(planCourses) {
		this.#requirements = DEGREE_REQUIREMENTS[findPlanId(this.#planCode, planCourses)] || [];
		if (!this.#requirements.length) return;

		let getOptions = isCertification => this.#requirements
			.filter(requirement => !!requirement.isCertification === isCertification)
			.map(({id, menuName}) => ({value: id, text: menuName}));
		this.#toolbarDiv.insertAdjacentHTML("beforeend", `
			<label class="uh-degree-requirements">Ver requisitos de ${Select({
				options: [{value: "", text: "toda la carrera"}, ...getOptions(false), {label: "Certificaciones", options: getOptions(true)}],
				value: "",
			})}</label>
		`);
		this.#summaryDiv = document.createElement("div");
		this.#summaryDiv.className = "uh-degree-requirements-summary";
		this.#summaryDiv.setAttribute("role", "status");
		this.#planDiv.before(this.#summaryDiv);
		highlightDependencies(this.#planDiv.parentElement);
		this.#toolbarDiv.querySelector(".uh-degree-requirements select").addEventListener("change", e => {
			this.#selectedId = e.target.value;
			this.#render();
		});
	}

	// Call it every time the plan table is drawn again. The year is only for when the table shows how that year ends.
	update(planCourses, passedCourseCodes, year) {
		if (!this.#requirements) this.#init(planCourses);
		if (!this.#requirements.length) return;
		this.#planCourses = planCourses;
		this.#passedCourseCodes = passedCourseCodes;
		this.#year = year;
		this.#render();
	}

	#render() {
		let requirement = this.#requirements.find(requirement => requirement.id === this.#selectedId);
		let progress = requirement && checkDegreeRequirement(requirement, this.#planCourses, this.#passedCourseCodes);
		this.#planDiv.querySelectorAll(".course").forEach(element => {
			let isRequired = !!progress && progress.courseCodes.includes(element.dataset.courseCode);
			element.classList.toggle("not-required", !!progress && !isRequired);
			if (element.dataset.onlyRequired !== undefined) element.classList.toggle("hidden", !isRequired); // It is only part of this degree.
		});
		this.#summaryDiv.innerHTML = requirement ? DegreeSummary({requirement, progress, year: this.#year}) : "";
	}
}
