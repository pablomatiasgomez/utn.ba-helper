import {getCourseLabel, getNickname, isSameCourse} from './CourseNicknames.js';

describe('CourseNicknames', () => {
	it('looks for the code, with or without zeros at the start', () => {
		expect(getNickname({courseCode: "950702"})).toBe("AM1");
		expect(getNickname({courseCode: "082026"})).toBe("PdP");
		expect(getNickname({courseCode: "82026"})).toBe("PdP");
	});

	it('uses the name when two courses share the code', () => {
		expect(getNickname({courseCode: "950296", courseName: "Instalaciones Termomecánicas"})).toBe("ITme");
		expect(getNickname({courseCode: "950296", courseName: "Instalaciones Eléctricas y Acústicas"})).toBe("IEA");
		expect(getNickname({courseCode: "950296", courseName: "Otra"})).toBeNull();
	});

	it('uses the name when the code is unknown', () => {
		expect(getNickname({courseCode: "1", courseName: "TEORÍA DEL BUQUE I"})).toBe("TB1");
	});

	it('shows the code when there is no nickname', () => {
		expect(getCourseLabel({courseCode: "123", courseName: "Criptografía"})).toBe("123");
	});

	it('knows when two are the same course', () => {
		expect(isSameCourse({courseCode: "232030", courseName: "Base de Datos"}, {courseName: "Bases de Datos"})).toBe(true);
		expect(isSameCourse({courseCode: "1", courseName: "Criptografía"}, {courseName: "Ciberseguridad"})).toBe(false);
	});
});
