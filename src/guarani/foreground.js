// This script runs in the page's MAIN world (see manifest.json), so it can patch the page's history functions and access the page's `kernel`.
// Errors thrown here are not visible to the isolated world (where Embrace and our error handling live),
// so we catch them and forward them through an event that main.js listens to.
(function () {
	// Guaraní also serves non-HTML documents (e.g. PDF exports like /autogestion/grado/actuacion_provisoria/generar_pdf_promociones),
	// which match our content script pattern but have no `kernel`, so there is nothing to do there.
	if (document.contentType !== "text/html") return;

	let reportError = (name, e) => {
		console.error(`Error while executing foreground.${name}`, e);
		// The detail is sent as a JSON string: it crosses from the MAIN world to the isolated world, and plain objects are not always readable there.
		window.dispatchEvent(new CustomEvent("__utn_ba_event_foreground_error", {
			detail: JSON.stringify({
				name: name,
				errorName: e?.name,
				message: e?.message ?? String(e),
				stack: e?.stack,
			}),
		}));
	};
	let wrap = (name, fn) => function () {
		try {
			return fn.apply(this, arguments);
		} catch (e) {
			reportError(name, e);
		}
	};

	// Used in all pages to know when we navigate through the app
	wrap("history", () => {
		window.history.pushState = (f => function pushState() {
			f.apply(this, arguments); // pushState returns void so no need to return value.
			window.dispatchEvent(new Event("locationchange"));
		})(window.history.pushState);

		window.history.replaceState = (f => function replaceState() {
			f.apply(this, arguments); // replaceState returns void so no need to return value.
			window.dispatchEvent(new Event("locationchange"));
		})(window.history.replaceState);

		window.addEventListener('popstate', () => {
			window.dispatchEvent(new Event("locationchange"));
		});
	})();

	//------------

	// Events used in PreInscriptionPage:
	wrap("kernelEvents", () => {
		// Known pages that are not part of the Guaraní app, so they don't have `kernel`: the ones outside of /autogestion/grado
		// (which we don't handle, see main.js), and the maintenance page, which is served under any url.
		// Any other page without `kernel` is still reported, so that we find out if something changes in the site.
		let isInGradoPage = window.location.pathname.startsWith("/autogestion/grado");
		let isMaintenancePage = document.title.trim() === "Sitio en Mantenimiento";
		if (typeof kernel === "undefined" && (!isInGradoPage || isMaintenancePage)) return;

		let forwardKernelEvent = kernelEventName => kernel.evts.escuchar(kernelEventName, wrap(`kernelEvent.${kernelEventName}`, e => {
			window.dispatchEvent(new CustomEvent(`__utn_ba_event_${kernelEventName}`, {detail: e}));
		}), true);
		forwardKernelEvent("comision_preinscripta");
		forwardKernelEvent("comision_despreinscripta");
		forwardKernelEvent("setear_comisiones_insc_alternativa");
	})();
})();
