import {getCicloLectivo, getWeightedGrade} from './CicloLectivo.js';

describe('getCicloLectivo', () => {
	it('returns the previous year before the March 15th cutoff', () => {
		expect(getCicloLectivo(new Date(2024, 0, 10))).toBe(2023);
		expect(getCicloLectivo(new Date(2024, 2, 14))).toBe(2023);
	});

	it('returns the same year from the March 15th cutoff on', () => {
		expect(getCicloLectivo(new Date(2024, 2, 15))).toBe(2024);
		expect(getCicloLectivo(new Date(2024, 11, 31))).toBe(2024);
	});
});

describe('getWeightedGrade', () => {
	it('weights grades from before the 2017 ciclo lectivo (Ordenanza 1549)', () => {
		expect(getWeightedGrade(new Date(2016, 5, 1), 2)).toBe(2.67);
		expect(getWeightedGrade(new Date(2016, 5, 1), 4)).toBe(6);
		expect(getWeightedGrade(new Date(2016, 5, 1), 10)).toBe(10);
		// Still ciclo lectivo 2016:
		expect(getWeightedGrade(new Date(2017, 1, 1), 5)).toBe(6.67);
	});

	it('keeps grades from the 2017 ciclo lectivo on', () => {
		expect(getWeightedGrade(new Date(2017, 2, 15), 5)).toBe(5);
		expect(getWeightedGrade(new Date(2024, 5, 1), 2)).toBe(2);
	});
});
