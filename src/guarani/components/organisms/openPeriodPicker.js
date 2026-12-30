import {ANNUAL, fromCalendarYear, getCalendarYear, parseMoment} from '../../plan/Moment.js';
import {PeriodPicker} from '../molecules/PeriodPicker.js';
import {getConflictText} from '../planTexts.js';
import {openPopover} from './Popover.js';

// Opens the menu to choose when to take a course or its final exam.
// onChoose gets the moment, or null to take it out. If the menu should open again for the next choice, it also gets true.
export function openPeriodPicker({plan, courseCode, container, anchor, onChoose}) {
	let owesFinalExam = plan.owesFinalExam(courseCode);
	let planned = plan.getPlanned(courseCode);
	let years = plan.getOptionYears(courseCode);
	let getOptions = year => plan.getOptions(courseCode, year).map(moment => ({moment, isMissing: plan.getMissing(courseCode, moment).length > 0}));
	let year = planned && years.includes(getCalendarYear(planned)) ? getCalendarYear(planned) : years.find(year => getOptions(year).some(option => !option.isMissing)) || years[0];
	let question = "¿Cuándo la vas a cursar?";
	if (owesFinalExam) question = "¿Cuándo vas a rendir el final?";
	else if (plan.isInProgress(courseCode)) question = "La estás cursando. ¿A cuándo la pasás?";

	let getHtml = year => PeriodPicker({
		name: plan.getName(courseCode),
		question,
		conflict: getConflictText(plan, courseCode),
		years,
		year,
		options: getOptions(year),
		planned,
		canRemove: plan.canUnplan(courseCode),
		isSummerSchool: !owesFinalExam && plan.canGoToSummerSchool(courseCode, year),
	});
	let popover = openPopover({
		container,
		anchor,
		label: plan.getName(courseCode),
		html: getHtml(year),
		onClick: (e, popover) => {
			let momentButton = e.target.closest("[data-moment]");
			let isRemoving = !!e.target.closest("[data-action=remove]");
			if (!momentButton && !isRemoving) return;
			popover.close();
			onChoose(isRemoving ? null : parseMoment(momentButton.dataset.moment));
		},
		onChange: (e, popover) => {
			let year = Number(e.target.value);
			if (!year) return;
			if (!e.target.hasAttribute("data-only-annual")) {
				popover.setHtml(getHtml(year));
				popover.focus("select");
				return;
			}
			// An annual course only needs the year. The menu stays open, so with the keyboard you can go on to the next year.
			popover.close();
			onChoose(fromCalendarYear(year, ANNUAL), true);
		},
	});
	popover.focus(".periods [aria-pressed=true]", "select");
}
