// How each course is right now, to compare it with the next time.
export function getStatuses(plan) {
	return Object.fromEntries(plan.getCourses()
		.map(({courseCode}) => [courseCode, plan.getStatus(courseCode)])
		.filter(([, status]) => !!status));
}

// What changed since those statuses. Without a status, the course is not in your history anymore.
export function getNews(plan, oldStatuses) {
	let statuses = getStatuses(plan);
	return [...new Set([...Object.keys(oldStatuses), ...Object.keys(statuses)])]
		.filter(courseCode => oldStatuses[courseCode] !== statuses[courseCode])
		.map(courseCode => ({courseCode, status: statuses[courseCode] || null}));
}
