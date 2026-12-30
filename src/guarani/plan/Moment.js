import {getCicloLectivo} from '../CicloLectivo.js';

export const ANNUAL = "ANNUAL";
export const FIRST = "1C";
export const SECOND = "2C";
export const FEBRUARY = "FEB";

// A moment is {year, period}. The year is the ciclo lectivo, so february belongs to the year that is ending.
// To compare them, each year has three steps: 1C, 2C and february.
const STEPS = {[FIRST]: 0, [SECOND]: 1, [FEBRUARY]: 2};

// When it starts, as a number that can be compared.
export function getStart({year, period}) {
	return year * 3 + (period === ANNUAL ? 0 : STEPS[period]);
}

// When it ends, as a number that can be compared.
export function getEnd({year, period}) {
	return year * 3 + (period === ANNUAL ? 1 : STEPS[period]);
}

// The last thing that happens in a ciclo lectivo, which is february.
export function getEndOfYear(year) {
	return year * 3 + 2;
}

// The year you would see in a calendar.
export function getCalendarYear({year, period}) {
	return period === FEBRUARY ? year + 1 : year;
}

// Builds a moment from the calendar year.
export function fromCalendarYear(calendarYear, period) {
	return {year: period === FEBRUARY ? calendarYear - 1 : calendarYear, period};
}

export function isSameMoment(a, b) {
	return !!a && !!b && a.year === b.year && a.period === b.period;
}

// The short text for a moment. Vague ones only show the year, because we are guessing the rest.
export function getMomentLabel(moment) {
	if (moment.isVague) return String(moment.year);
	if (moment.period === FEBRUARY) return `Feb ${moment.year + 1}`;
	return `${moment.period === ANNUAL ? "Anual" : moment.period} ${moment.year}`;
}

// Where we are today, as a number that can be compared.
export function getCurrentStep(today) {
	let year = getCicloLectivo(today);
	if (today.getFullYear() > year || (today.getMonth() === 11 && today.getDate() >= 20)) return getEndOfYear(year);
	return year * 3 + (today.getMonth() >= 7 ? 1 : 0);
}

// If the course can be both annual or not, the date alone does not tell which one it was.
function withPeriod(year, period, periods) {
	if (periods.length === 1) return {year, period: periods[0]};
	return periods.includes(ANNUAL) ? {year, period, isVague: true} : {year, period};
}

// Guesses when a course was taken from the date it was signed. Until april it is a recuperatorio of the year before.
export function getCourseMoment(date, periods) {
	let month = date.getMonth();
	if (month <= 3) return withPeriod(date.getFullYear() - 1, SECOND, periods);
	return withPeriod(date.getFullYear(), month >= 9 ? SECOND : FIRST, periods);
}

// Guesses when a final exam was taken from its date.
export function getFinalExamMoment(date) {
	let year = getCicloLectivo(date);
	if (date.getFullYear() > year) return {year, period: FEBRUARY};
	return {year, period: date.getMonth() >= 8 ? SECOND : FIRST};
}

// Guesses the period of a course in progress. If it started in march and it is still going in september, it is annual.
export function getInProgressMoment(date, periods, today) {
	let year = getCicloLectivo(date);
	if (date.getMonth() >= 6) return {year, period: periods.length === 1 ? periods[0] : SECOND};
	if (periods.length === 1) return {year, period: periods[0]};
	let isStillGoing = getCicloLectivo(today) > year || today.getMonth() >= 8;
	return {year, period: periods.includes(ANNUAL) && isStillGoing ? ANNUAL : FIRST};
}

// The next time a course is given, if you had to take it again.
export function getNextMoment({year, period}) {
	if (period === ANNUAL) return {year: year + 1, period: ANNUAL};
	return period === FIRST ? {year, period: SECOND} : {year: year + 1, period: FIRST};
}

// To keep a moment in an attribute of the page and read it back.
export function serializeMoment({year, period}) {
	return `${year},${period}`;
}

export function parseMoment(text) {
	let [year, period] = text.split(",");
	return {year: Number(year), period};
}
