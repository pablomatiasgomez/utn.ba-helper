import {escapeHtml, getOverallScoreSpan, getProfessorLi} from './RenderHelpers.js';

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
