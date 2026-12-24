// What each degree and certification asks for, by plan code. Guarani does not give us this, so we keep it by hand.
// Courses go by name, and we find them in your plan by nickname or name. An elective is any one of that level, or any one of those names.
const DEVELOPER_CERTIFICATION_NOTES = "Es una insignia digital: no suma cursadas ni exámenes. Se pide al Departamento por la Ventanilla Virtual. Fuente: Resolución CD 2312/26.";
const DEVELOPER_CERTIFICATION_URL = "https://frba.utn.edu.ar/sistemas/";

const INITIAL_DEVELOPER_COURSES = [
	"Lógica y Estructuras Discretas",
	"Algoritmos y Estructuras de Datos",
	"Sintaxis y Semántica de los Lenguajes",
	"Paradigmas de Programación",
];

export const DEGREE_REQUIREMENTS = {
	"K23": [
		{
			id: "intermediate-degree",
			menuName: "Título intermedio",
			name: "Título intermedio: Analista Desarrollador/a Universitario/a de Sistemas de Información",
			courses: [
				// Nivel 1
				"Sistemas y Procesos de Negocio",
				"Análisis Matemático I",
				"Lógica y Estructuras Discretas",
				"Algoritmos y Estructuras de Datos",
				"Arquitectura de Computadoras",
				"Álgebra y Geometría Analítica",
				"Física I",
				"Ingeniería y Sociedad",
				// Nivel 2
				"Análisis de Sistemas de Información",
				"Análisis Matemático II",
				"Sintaxis y Semántica de los Lenguajes",
				"Paradigmas de Programación",
				"Inglés I",
				"Física II",
				"Sistemas Operativos",
				"Probabilidad y Estadística",
				// Nivel 3 y 4
				"Diseño de Sistemas de Información",
				"Inglés II",
				"Economía",
				"Desarrollo de Software",
				"Bases de Datos",
				"Comunicación de Datos",
				"Análisis Numérico",
				"Seminario Integrador",
			],
			elective: {
				description: "una electiva de nivel 3",
				level: 3,
			},
			notes: "El Seminario Integrador se rinde último, con todo lo demás aprobado. Fuente: Ordenanzas 1910 y 1911.",
		},
		{
			id: "initial-developer",
			menuName: "Desarrollador Inicial",
			name: "Certificación Desarrollador Inicial de Software",
			isCertification: true,
			courses: INITIAL_DEVELOPER_COURSES,
			notes: DEVELOPER_CERTIFICATION_NOTES,
			requestUrl: DEVELOPER_CERTIFICATION_URL,
		},
		{
			id: "advanced-developer",
			menuName: "Desarrollador Avanzado",
			name: "Certificación Desarrollador Avanzado de Software",
			isCertification: true,
			courses: [
				...INITIAL_DEVELOPER_COURSES,
				"Desarrollo de Software",
				"Bases de Datos",
			],
			elective: {
				description: "una electiva de Desarrollo de Software, Computación y Comunicación de Datos o Sistemas Inteligentes",
				names: [
					// Desarrollo de Software
					"Patrones Algorítmicos",
					"Técnicas Avanzadas de Programación",
					"Técnicas de Gráficos por Computadora",
					"Tecnologías Avanzadas en la Construcción de Software",
					"Arquitecturas de Software Concurrente",
					"Bases de Datos noSQL",
					"Desarrollo de Aplicaciones para Dispositivos Móviles",
					// Computacion y Comunicacion de Datos
					"Plataformas de Virtualización",
					"Procesamiento de Imágenes y Señales",
					"Sistemas Avanzados de Servicios Tecnológicos y Telecomunicaciones",
					"Tecnologías Avanzadas en Redes",
					// Sistemas Inteligentes
					"Procesamiento del Lenguaje Natural",
					"Bioinformática",
					"Desarrollo de Modelos Analíticos",
					"Inteligencia Artificial Avanzada",
				],
			},
			notes: DEVELOPER_CERTIFICATION_NOTES,
			requestUrl: DEVELOPER_CERTIFICATION_URL,
		},
	],
};
