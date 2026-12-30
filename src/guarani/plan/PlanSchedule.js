let getSchedule = () => null;

// A meeting point. The planner leaves here what you planned, and the rest of the page can read it.
// Without a planner there is nothing here, and everything else keeps working.
export function provideSchedule(newGetSchedule) {
	getSchedule = newGetSchedule || (() => null);
}

export function readSchedule() {
	return getSchedule();
}
