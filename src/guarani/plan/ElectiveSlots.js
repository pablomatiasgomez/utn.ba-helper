const LEVEL_NAMES = {3: "3.er", 4: "4.º", 5: "5.º"};

const isSameDependency = (a, b) => a.kind === b.kind && a.requirement === b.requirement && a.courseCode === b.courseCode;
const isForRegister = dependency => dependency.kind === "REGISTER";
const getDependencies = (course, isIncluded) => course.dependencies.filter(dependency => isIncluded(dependency) && dependency.courseCode !== course.courseCode);

// What all the electives of a place ask for.
function getCommonDependencies(slot, isIncluded) {
	let [first, ...others] = slot.options.map(course => getDependencies(course, isIncluded));
	return first.filter(a => others.every(dependencies => dependencies.some(b => isSameDependency(a, b))));
}

// Puts the electives in their places. The ones you already took go first in the free ones.
export function fillSlots({planCourses, savedSlots, offerings, isStarted}) {
	let electives = planCourses.filter(course => course.elective);
	let slots = electives.length ? offerings.getElectiveSlots().map(slot => {
		// Levels 3 and 4 share the same electives.
		let options = electives.filter(course => slot.level >= 5 ? course.level >= 5 : course.level < 5);
		let courseCode = savedSlots[slot.id];
		return {...slot, options, courseCode: options.some(course => course.courseCode === courseCode) ? courseCode : null};
	}).filter(slot => slot.options.length) : [];
	electives
		.filter(({courseCode}) => isStarted(courseCode))
		.filter(({courseCode}) => !slots.some(slot => slot.courseCode === courseCode))
		.forEach(course => {
			let slot = slots.find(slot => !slot.courseCode && slot.options.includes(course));
			if (slot) slot.courseCode = course.courseCode;
		});

	let slotCourses = slots.map(slot => {
		let course = slot.options.find(course => course.courseCode === slot.courseCode);
		if (course) return {...course, level: slot.level, isChosen: true};
		return {
			courseCode: slot.id,
			courseName: `Electiva de ${LEVEL_NAMES[slot.level]} nivel`,
			level: slot.level,
			elective: true,
			isPlaceholder: true,
			// Only what all of them ask for, plus signing it before the final exam like any other course.
			dependencies: getCommonDependencies(slot, () => true).concat({kind: "TAKE_FINAL_EXAM", requirement: "SIGNED", courseCode: slot.id}),
		};
	});
	let slotCodes = slotCourses.map(course => course.courseCode);
	return {slots, courses: planCourses.filter(course => !slotCodes.includes(course.courseCode)).concat(slotCourses)};
}

// What all the electives of a place ask for before taking them.
export function getSlotDependencies(slot) {
	return getCommonDependencies(slot, isForRegister);
}

// The electives for a place, by area, with what each one asks for on top of the rest. The ones used in other places are marked.
export function getSlotOptions(slot, slots, offerings) {
	let common = getSlotDependencies(slot);
	let areas = new Map();
	slot.options.forEach(course => {
		let area = offerings.getElectiveArea(course);
		areas.set(area, [...(areas.get(area) || []), {
			courseCode: course.courseCode,
			courseName: course.courseName,
			isTaken: slots.some(other => other !== slot && other.courseCode === course.courseCode),
			isSelected: slot.courseCode === course.courseCode,
			extraDependencies: getDependencies(course, isForRegister).filter(a => !common.some(b => isSameDependency(a, b))),
		}]);
	});
	return [...areas].map(([area, courses]) => ({area, courses}));
}
