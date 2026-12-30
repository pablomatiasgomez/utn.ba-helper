import {getCourseLabel} from '../../plan/CourseNicknames.js';
import {ELECTIVE_HOURS} from '../../plan/CourseOfferings.js';
import {ElectivePicker} from '../molecules/ElectivePicker.js';
import {openPopover} from './Popover.js';

// Opens the list to choose the elective for a place. onChoose gets its code, or nothing to leave it undefined.
export function openElectivePicker({plan, courseCode, container, anchor, onChoose}) {
	let slot = plan.getSlot(courseCode);
	let getRequirements = dependencies => {
		let getLabels = requirement => dependencies.filter(dependency => dependency.requirement === requirement).map(({courseCode}) => getCourseLabel({courseCode, courseName: plan.getName(courseCode)}));
		return {signed: getLabels("SIGNED"), passed: getLabels("PASSED")};
	};
	let areas = plan.getSlotOptions(courseCode).map(({area, courses}) => ({area, courses: courses.map(course => ({...course, extraRequirements: getRequirements(course.extraDependencies)}))}));
	let popover = openPopover({
		container,
		anchor,
		label: "Elegir electiva",
		html: ElectivePicker({name: `Electiva de nivel ${slot.level}`, hours: ELECTIVE_HOURS, requirements: getRequirements(plan.getSlotDependencies(courseCode)), areas, hasElective: !!plan.saved.slots[slot.id]}),
		onClick: (e, popover) => {
			let button = e.target.closest("[data-elective]:enabled");
			if (!button) return;
			popover.close();
			onChoose(button.dataset.elective);
		},
	});
	popover.focus(".options [aria-pressed=true]", ".options button:not(:disabled)");
}
