import {escapeHtml, getColorForAvg, getOverallScoreSpan, getProfessorLi, getSchedulesAsString} from './RenderHelpers.js';

describe('escapeHtml', () => {
	it('escapes html special characters', () => {
		expect(escapeHtml(`<img src=x onerror="alert('x')">&`)).toBe("&lt;img src=x onerror=&quot;alert(&#39;x&#39;)&quot;&gt;&amp;");
	});

	it('leaves plain text untouched', () => {
		expect(escapeHtml("Simulación (082041) - Comisión: K4053")).toBe("Simulación (082041) - Comisión: K4053");
	});

	it('stringifies non string values', () => {
		expect(escapeHtml(85)).toBe("85");
		expect(escapeHtml(null)).toBe("null");
		expect(escapeHtml(undefined)).toBe("undefined");
	});
});

describe('getProfessorLi', () => {
	const PAYLOAD = `<img src=x onerror="alert(1)">`;

	it('does not inject html from the professor name or role, with surveys', () => {
		document.body.innerHTML = `<ul>${getProfessorLi({name: PAYLOAD, role: PAYLOAD, kind: "DOCENTE", overallScore: 85})}</ul>`;
		expect(document.querySelector("img")).toBeNull();
		expect(document.querySelector("a").textContent).toBe(PAYLOAD);
	});

	it('does not inject html from the professor name or role, without surveys', () => {
		document.body.innerHTML = `<ul>${getProfessorLi({name: PAYLOAD, role: PAYLOAD, kind: "DOCENTE"})}</ul>`;
		expect(document.querySelector("img")).toBeNull();
		expect(document.querySelector("li").textContent).toBe(`${PAYLOAD} (${PAYLOAD})`);
	});
});

describe('getOverallScoreSpan', () => {
	it('does not inject html from the score', () => {
		document.body.innerHTML = getOverallScoreSpan(`<img src=x>`);
		expect(document.querySelector("img")).toBeNull();
	});
});

describe('getSchedulesAsString', () => {
	it('returns a dash when there are no schedules', () => {
		expect(getSchedulesAsString(null)).toBe("-");
		expect(getSchedulesAsString(undefined)).toBe("-");
	});

	it('formats each schedule with its day, shift and hours', () => {
		expect(getSchedulesAsString([
			{day: "MONDAY", shift: "NIGHT", firstHour: 0, lastHour: 2},
			{day: "THURSDAY", shift: "MORNING", firstHour: 3, lastHour: 5},
		])).toBe("Lunes (Noche) 18:15hs a 20:30hs y Jueves (Mañana) 10:15hs a 12:30hs");
	});
});

describe('getColorForAvg', () => {
	it('returns red below 60, yellow from 60 to 79 and green from 80', () => {
		expect(getColorForAvg(59.9)).toBe("rgba(213, 28, 38, 1)");
		expect(getColorForAvg(60)).toBe("rgba(244, 210, 36, 1)");
		expect(getColorForAvg(79.9)).toBe("rgba(244, 210, 36, 1)");
		expect(getColorForAvg(80)).toBe("rgba(25, 177, 53, 1)");
	});

	it('uses the given alpha', () => {
		expect(getColorForAvg(90, 0.1)).toBe("rgba(25, 177, 53, 0.1)");
	});
});
