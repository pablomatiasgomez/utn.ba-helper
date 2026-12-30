import {Toast} from '../molecules/Toast.js';

// The place where the messages show up. Each one leaves on its own after a while.
export class Toaster {
	#div;
	#timeout;

	constructor(previousElement, onUndo) {
		this.#div = document.createElement("div");
		this.#div.className = "uh-toast";
		this.#div.setAttribute("role", "status");
		previousElement.after(this.#div);
		this.#div.addEventListener("click", e => e.target.closest("[data-action=undo]") && onUndo());
	}

	get element() {
		return this.#div;
	}

	show(text, canUndo = false) {
		this.#div.innerHTML = Toast({text, canUndo});
		this.#hideLater(canUndo ? 9000 : 4500);
	}

	#hideLater(delay) {
		clearTimeout(this.#timeout);
		this.#timeout = setTimeout(() => {
			if (this.#div.contains(document.activeElement)) return this.#hideLater(3000); // Someone is about to press undo.
			this.#div.innerHTML = "";
		}, delay);
	}
}
