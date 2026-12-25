import {ANNUAL, FIRST, SECOND} from './Moment.js';
import {isSameCourse} from './CourseNicknames.js';

const ONLY_ANNUAL = [ANNUAL];
const ONLY_QUARTERLY = [FIRST, SECOND];
const ANY = [ANNUAL, FIRST, SECOND];

const SOFTWARE = "Desarrollo de Software";
const INTELLIGENT_SYSTEMS = "Sistemas Inteligentes";
const COMPUTING = "Computación y Comunicación de Datos";
const MANAGEMENT = "Gestión Ingenieril";

export const ELECTIVE_HOURS = 6; // Per week. All of them are the same.

// When each course is given, by plan code. Guarani does not tell this for courses you did not take yet.
// It comes from the official programs. Courses that are not in any list are quarterly.
const OFFERINGS = {
	"K23": {
		annual: [
			"Sistemas y Procesos de Negocio",
			"Lógica y Estructuras Discretas",
			"Algoritmos y Estructuras de Datos",
			"Arquitectura de Computadoras",
			"Análisis de Sistemas de Información",
			"Diseño de Sistemas de Información",
			"Administración de Sistemas de Información",
			"Proyecto Final",
			"Práctica Profesional Supervisada",
		],
		any: [
			"Análisis Matemático I",
			"Análisis Matemático II",
			"Álgebra y Geometría Analítica",
			"Física I",
			"Física II",
			"Probabilidad y Estadística",
		],
		// The summer school changes every year, so check the announcement before adding a new one.
		summerSchool: {
			calendarYear: 2027,
			courses: [
				"Análisis Matemático I",
				"Análisis Matemático II",
				"Álgebra y Geometría Analítica",
				"Probabilidad y Estadística",
				"Física I",
				"Física II",
				"Algoritmos y Estructuras de Datos",
				"Lógica y Estructuras Discretas",
			],
		},
		// How many electives you need per level.
		electiveSlots: {3: 1, 4: 2, 5: 4},
		electiveAreas: {
			[SOFTWARE]: ["Patrones Algorítmicos", "Técnicas Avanzadas de Programación", "Técnicas de Gráficos por Computadora", "Tecnologías Avanzadas en la Construcción de Software", "Arquitecturas de Software Concurrente", "Bases de Datos noSQL", "Desarrollo de Aplicaciones para Dispositivos Móviles"],
			[INTELLIGENT_SYSTEMS]: ["Procesamiento del Lenguaje Natural", "Bioinformática", "Desarrollo de Modelos Analíticos", "Inteligencia Artificial Avanzada"],
			[COMPUTING]: ["Plataformas de Virtualización", "Procesamiento de Imágenes y Señales", "Sistemas Avanzados de Servicios Tecnológicos y Telecomunicaciones", "Tecnologías Avanzadas en Redes"],
			[MANAGEMENT]: ["Administración Estratégica del Capital Humano", "Ciberseguridad", "Comunicación Gráfica y Visual", "Creatividad e Innovación", "Criptografía", "Experiencia de Usuario y Accesibilidad", "Gerenciamiento de Proyectos de Sistemas de Información", "Gestión del Talento Humano", "Ingeniería de Requisitos", "Metodología de Investigación Científico-Tecnológica", "Metodología de la Conducción de Equipos de Trabajo", "Química Ambiental", "Tendencias y Escenarios Tecnológicos", "Transformación Digital", "Ciberseguridad Industrial", "Ciudades Digitales y Gobierno Electrónico", "Dirección Estratégica", "Economía del Conocimiento", "Gestión Comercial de Soluciones de Tecnologías de la Información", "Gestión de Empresas Digitales", "Gestión de la Transformación Organizacional", "Inteligencia de Negocios", "Marcos de Referencia de Calidad en TI", "Modelos Organizacionales", "Neurociencia Aplicada", "Pericias Informáticas", "Seguridad en Aplicaciones Web", "Sistemas de Costos y Presupuestos", "Tecnologías Aplicadas a Soluciones de Datos"],
		},
	},
};

const hasName = (names, course) => names.some(courseName => isSameCourse({courseName}, course));

// What we know about when the courses of a plan are given. Without data, everything is possible.
export class CourseOfferings {
	#data;

	constructor(planId) {
		this.#data = Object.hasOwn(OFFERINGS, planId) ? OFFERINGS[planId] : null;
	}

	getPeriods(course) {
		if (!this.#data) return ANY;
		if (course.elective) return ONLY_QUARTERLY;
		if (hasName(this.#data.annual, course)) return ONLY_ANNUAL;
		return hasName(this.#data.any, course) ? ANY : ONLY_QUARTERLY;
	}

	isInSummerSchool(course, calendarYear) {
		let summerSchool = this.#data?.summerSchool;
		return summerSchool?.calendarYear === calendarYear && hasName(summerSchool.courses, course);
	}

	// The places for electives, as {id, level}. The ids are ours, they never match a real code.
	getElectiveSlots() {
		return Object.entries(this.#data?.electiveSlots || {})
			.flatMap(([level, count]) => Array.from({length: count}, (_, i) => ({id: `E${level}.${i + 1}`, level: Number(level)})));
	}

	getElectiveArea(course) {
		let areas = Object.entries(this.#data?.electiveAreas || {});
		return areas.find(([, names]) => hasName(names, course))?.[0] || "Otras";
	}
}
