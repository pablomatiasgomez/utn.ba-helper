import './PreInscripcionPage.css';
import {Consts} from '../Consts.js';
import {escapeHtml, getProfessorLi} from '../custompages/RenderHelpers.js';

export class PreInscripcionPage {
	#pagesDataParser;
	#utils;
	#apiConnector;
	#addPreviousProfessorsTableEventFn;
	#addPreviousProfessorsTableEventWithDelayFn;

	constructor(pagesDataParser, utils, apiConnector) {
		this.#pagesDataParser = pagesDataParser;
		this.#utils = utils;
		this.#apiConnector = apiConnector;
	}

	#addClassSchedulesFilter(alternativesCombo, filtersDiv, previousProfessorsTableBody) {
		let branches = new Set();
		let schedules = new Set();
		let yearQuarters = new Set();

		// Collect all combinations for each of the filters:
		Array.from(alternativesCombo.options).forEach(option => {
			let values = option.text.split("|");
			if (values.length !== 5) return;
			branches.add(values[1].trim());
			values[2].trim().split(",").map(day => day.trim().split(" ")[0]).forEach(schedule => schedules.add(schedule.trim()));
			yearQuarters.add(values[3].trim());
		});

		let createFilterOptions = opts => {
			return Array.from(opts).map(opt => `
				<input type="checkbox" checked id="${escapeHtml(opt)}" value="${escapeHtml(opt)}">
				<label for="${escapeHtml(opt)}">${escapeHtml(opt)}</label>
			`).join(" | ");
		}

		let dayOrder = Object.values(Consts.DAYS).map(d => d.substring(0, 2));
		let shiftOrder = Object.values(Consts.TIME_SHIFTS).map(s => s[0].toLowerCase());
		let sortedSchedules = Array.from(schedules).sort((a, b) => {
			const dayA = a.substring(0, 2), dayB = b.substring(0, 2);
			const shiftA = a.match(/\((\w)\)/)?.[1], shiftB = b.match(/\((\w)\)/)?.[1];
			return (dayOrder.indexOf(dayA) - dayOrder.indexOf(dayB))
				|| (shiftOrder.indexOf(shiftA) - shiftOrder.indexOf(shiftB));
		});

		// Adds the checkboxes html
		filtersDiv.insertAdjacentHTML("beforeend", `
			<div class="filter">
				<span style="font-weight: bold;">Sede: </span>
				${createFilterOptions(branches)}
			</div>
			<div class="filter">
				<span style="font-weight: bold;">Cuatrimestre: </span>
				${createFilterOptions(yearQuarters)}
			</div>
			<div class="filter">
				<span style="font-weight: bold;">Turno: </span>
				${createFilterOptions(sortedSchedules)}
			</div>
			<a href="#" class="btn btn-info btn-small">Filtrar</a>
		`);

		let filterClassSchedules = function () {
			// For all the filter types (branches, schedules, yearQuarter) at least one option of each has to match.
			Array.from(alternativesCombo.options).forEach((option, i) => {
				if (i === 0) {
					// Force select first option and keep it visible
					alternativesCombo.value = option.value;
					return;
				}
				let visible = Array.from(filtersDiv.querySelectorAll(".filter")).every(filter => {
					return Array.from(filter.querySelectorAll("input:checked")).some(filterOpt => option.text.includes(filterOpt.value));
				});

				let optionId = option.getAttribute("data-option-id");
				// hide or show both the option and the row in the previous professors table:
				if (visible) {
					option.removeAttribute("hidden");
					previousProfessorsTableBody.querySelector(`tr[data-option-id='${optionId}']`).removeAttribute("hidden");
				} else {
					option.setAttribute("hidden", "");
					previousProfessorsTableBody.querySelector(`tr[data-option-id='${optionId}']`).setAttribute("hidden", "");
				}
			});
		}
		filtersDiv.querySelector("a").addEventListener('click', (event) => {
			event.preventDefault();
			this.#utils.runAsync("filterClassSchedules", filterClassSchedules);
		});
	}

	async #addPreviousProfessorsTable(alternativesCombo, filtersDiv, previousProfessorsTableBody) {
		let courseOptionsData = await this.#fetchCourseAlternatives();
		await this.#renderPreviousProfessorsTable(alternativesCombo, previousProfessorsTableBody, courseOptionsData);
		// Once everything is rendered, display filter box:
		this.#addClassSchedulesFilter(alternativesCombo, filtersDiv, previousProfessorsTableBody);
	}

	async #fetchCourseAlternatives() {
		// Avoid using cache as the endpoint is always the same but the student may register or unregister from the course.
		let response = await this.#pagesDataParser.fetchAjaxGETContents(location.href, false);
		if (!response.agenda || !response.agenda.comisiones) throw new Error(`Missing course alternatives for ${location.href}. response: ${JSON.stringify(response)}`);

		// `comisiones` may include the current class schedules. This is not a problem because we access the array by id.
		// But we could eventually filter them out by using the `cursadas` array if we confirm it
		return response.agenda.comisiones;
	}

	async #renderPreviousProfessorsTable(alternativesCombo, previousProfessorsTableBody, courseOptionsData) {
		let optionId = 0;
		let optionDetails = [];
		let previousProfessorsRequest = Array.from(alternativesCombo.options)
			.map(option => {
				let classData = courseOptionsData[option.value];
				if (!classData) return null;

				let classSchedule = this.#pagesDataParser.mapClassDataToClassSchedule(classData);

				// Set an optionId in the option text to identify in the table that is added later.
				optionId++;
				let textParts = option.textContent.split("|").map(t => t.trim());
				optionDetails.push(textParts.map(escapeHtml).join("<br>") + "<br>" + escapeHtml(classSchedule.classCode));

				option.textContent = `(${optionId}) | ${option.textContent} | ${classSchedule.classCode}`;
				option.setAttribute("data-option-id", optionId);

				return classSchedule;
			})
			.filter(req => !!req);

		// Returns a List that corresponds one to one with the request list, with maps that represent: year -> classCode (the new one) -> List of professors
		let response = await this.#apiConnector.getPreviousProfessors(previousProfessorsRequest);
		for (let i = 0; i < response.length; i++) {
			let previousProfessors = response[i];
			optionId = i + 1;

			let content = `<ul class="no-margin">`;
			Object.entries(previousProfessors)
				.sort((a, b) => (a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : 0))
				.forEach(([year, classes]) => {
					content += `<li>${escapeHtml(year)}<ul class="no-margin">`;
					Object.entries(classes)
						.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
						.forEach(([newClassCode, professors]) => {
							content += `<li>${escapeHtml(newClassCode)}<ul class="no-margin">`;
							professors.forEach(professor => {
								content += getProfessorLi(professor);
							});
							content += `</ul></li>`;
						});
					content += `</ul></li>`;
				});
			content += `</ul>`;

			const row = document.createElement("tr");
			row.setAttribute("data-option-id", optionId);
			row.innerHTML = `<td>(${optionId})</td><td>${optionDetails[i]}</td><td>${content}</td>`;
			previousProfessorsTableBody.appendChild(row);
		}
	}

	async init() {
		// Need to listen to course register changes, as the combo is reloaded, and we need to add the table again.
		// We need to un register them on close, as changing a course will trigger a new PreInscripcionPage.
		// Events triggered from foreground script:
		this.#addPreviousProfessorsTableEventFn = () => {
			let alternativesDiv = document.querySelector("#insc_alternativas .inscripcion-alternativa");
			if (!alternativesDiv) return; // There may be no div if for example the alternative already has a selected option.
			alternativesDiv.insertAdjacentHTML("beforebegin", `
					<div class="utnba-helper">
						<div class="alert info">
							<h3 style="text-align: center;">UTN.BA HELPER - Información importante</h3>
							<p><b>La información sobre profesores anteriores es provista por el "UTN.BA Helper" y no es parte del sistema de la UTN.</b></p>
							<p>La intención de esta tabla es, en base a datos colectados por el "UTN.BA Helper", intentar predecir que profesor va a estar en cada cursada, basándonos en los profesores que estuvieron en cursadas anteriores.
							<p>Para cada horario presentado en el combo de abajo, se muestra un item en la tabla, que puede ser identificado por el ID que es agregado al texto de cada opción, y que es mostrado en cada fila de la tabla.</p>
						</div>
						<div class="filters">
							<h3 id="titulo">Filtros</h3>
						</div>
						<div class="previous-professors">
							<h3 id="titulo">Profesores en años anteriores</h3>
							<table><tbody><tr><th>ID</th><th>Detalle</th><th>Profesores en años anteriores</th></tr></tbody></table>
						</div>
						<hr>
					</div>
				`);
			let alternativesCombo = document.querySelector('#comision');
			let filtersDiv = document.querySelector("#insc_alternativas .utnba-helper .filters");
			let previousProfessorsTableBody = document.querySelector("#insc_alternativas .utnba-helper .previous-professors tbody");
			this.#utils.runAsync("addPreviousProfessorsTable", () => this.#addPreviousProfessorsTable(alternativesCombo, filtersDiv, previousProfessorsTableBody));
		};
		// TODO replace this fixed delay with a MutationObserver on #insc_alternativas that waits for the combo to be re-rendered.
		//  Not done yet as it can only be tested during a pre-inscripción period.
		this.#addPreviousProfessorsTableEventWithDelayFn = () => setTimeout(this.#addPreviousProfessorsTableEventFn, 500);

		window.addEventListener("__utn_ba_event_comision_preinscripta", this.#addPreviousProfessorsTableEventFn);
		window.addEventListener("__utn_ba_event_comision_despreinscripta", this.#addPreviousProfessorsTableEventFn);
		window.addEventListener("__utn_ba_event_setear_comisiones_insc_alternativa", this.#addPreviousProfessorsTableEventWithDelayFn);
		return this.#addPreviousProfessorsTableEventFn();
	}

	close() {
		window.removeEventListener("__utn_ba_event_comision_preinscripta", this.#addPreviousProfessorsTableEventFn);
		window.removeEventListener("__utn_ba_event_comision_despreinscripta", this.#addPreviousProfessorsTableEventFn);
		window.removeEventListener("__utn_ba_event_setear_comisiones_insc_alternativa", this.#addPreviousProfessorsTableEventWithDelayFn);
	}
}
