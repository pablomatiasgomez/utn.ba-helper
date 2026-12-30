import './main.css';

import {log} from "@embrace-io/web-sdk";

import {initializeEmbrace} from '../Embrace.js';

import {ApiConnector} from '../ApiConnector.js';
import {Utils} from './Utils.js';
import {Store} from './Store.js';
import {PagesDataParser} from './PagesDataParser.js';

(function () {
	// Survey urls always have a token (e.g. /?ai=kolla||40000112&tm=1&h=53&t=TOKEN), without it Kolla shows its login page.
	if (!new URLSearchParams(window.location.search).has("t")) return;
	// Skip Kolla's own error page (e.g. when it fails to connect to its DB), there is no survey in it.
	if (document.title.trim() === "Error en la operación") return;

	initializeEmbrace("main-kolla");

	let apiConnector = new ApiConnector();
	let utils = new Utils(apiConnector);
	utils.runAsync("mainKolla", async function mainKolla() {
		let store = new Store();
		let pagesDataParser = new PagesDataParser(utils);

		// Kolla can also show the answers of a completed survey, using the same form but with all its fields disabled and without the finish button.
		// This is not part of kollaSurveyFormCompleted because the parser also uses it, and these forms do have the course and professor data.
		let answerFields = Array.from(document.querySelectorAll("#formulario input[type=radio], #formulario textarea"));
		let isReadOnly = answerFields.length > 0 && answerFields.every(field => field.disabled) && !document.getElementById("btn-finalizar");
		if (isReadOnly || pagesDataParser.kollaSurveyFormCompleted(document)) {
			log.message("Exiting completed kolla survey", 'info', {attributes: {location_href: location.href, reason: isReadOnly ? "read_only" : "message"}});
			return;
		}
		log.message("Entering kolla survey", 'info', {attributes: {location_href: location.href}});

		let finishButton = document.getElementById("btn-finalizar");
		if (!finishButton) throw new Error(`Couldn't find btn-finalizar in kolla page. Title: ${document.title}. Url: ${location.href}`);
		finishButton.addEventListener("mousedown", () => {
			utils.runAsync("surveyFinished", async function surveyFinished() {
				let hashedStudentId = await store.readHashedStudentIdFromStore();
				if (!hashedStudentId) throw new Error(`Couldn't find hashedStudentId within form url ${location.href}.`);

				let surveys = pagesDataParser.parseKollaSurveyForm(document, document.documentElement.outerHTML);
				if (surveys.length) {
					surveys.forEach(survey => survey.surveyTaker = hashedStudentId);
					return apiConnector.postProfessorSurveys(surveys);
				}
			});
		});
	});
})();
