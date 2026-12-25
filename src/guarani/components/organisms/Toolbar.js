import './Toolbar.css';

// The row of controls above the plan. Each feature adds its own, so the only way to know if they fit is to measure them.
// It marks itself as wrapped only when they really need a second row.
export function createToolbar() {
	let toolbar = document.createElement("div");
	toolbar.className = "uh-toolbar";
	let fit = () => {
		toolbar.classList.remove("wrapped");
		toolbar.classList.toggle("wrapped", toolbar.scrollWidth > toolbar.clientWidth);
	};
	new MutationObserver(fit).observe(toolbar, {childList: true, subtree: true});
	// Waiting for the next frame avoids changing the size while the browser is still measuring.
	if (window.ResizeObserver) new ResizeObserver(() => requestAnimationFrame(fit)).observe(toolbar);
	return toolbar;
}
