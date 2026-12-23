// "About this app" window, opened from the footer. A native <dialog>: Escape
// closes it and the page behind is out of reach. A click outside, × and OK
// close it too; the focus then goes back to what opened it.

import { closeOnClickOutside } from "../dialog.js";

const aboutLink = document.getElementById("aboutLink");
const dialog = document.getElementById("about_dialog");

export function initAboutModal() {
	aboutLink.addEventListener("click", (event) => {
		event.preventDefault();
		dialog.showModal();
	});
	closeOnClickOutside(dialog);
}
