import {InscripcionAExamenesPage} from './InscripcionAExamenesPage.js';

describe('InscripcionAExamenesPage', () => {
	it('adds a link to the datos censales page to the error message', async () => {
		document.body.innerHTML = `<div id="lista_materias"><div class="alert info strong">Debe completar los datos censales</div></div>`;
		let page = new InscripcionAExamenesPage();
		await page.init();
		page.close();

		let message = document.querySelector("#lista_materias > div.alert.info.strong");
		expect(message.textContent).toBe("Debe completar los datos censales o haciendo click AQUÍ");
		expect(message.querySelector("a").getAttribute("href")).toBe("/autogestion/grado/datos_censales");
	});

	it('does nothing when there is no error message', async () => {
		document.body.innerHTML = `<div id="lista_materias"></div>`;
		let html = document.body.innerHTML;
		await new InscripcionAExamenesPage().init();
		expect(document.body.innerHTML).toBe(html);
	});
});
