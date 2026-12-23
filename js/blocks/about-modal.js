// "About this app" window, opened from the footer. A native <dialog>: Escape
// closes it and the page behind is out of reach. A click outside, × and OK
// close it too; the focus then goes back to what opened it.
// It tells how to make the app the home page, with its address to copy.

import { t } from "../i18n.js";
import { closeOnClickOutside } from "../dialog.js";

const COPIED_FOR = 2000; // how long the button says the address was copied

const aboutLink = document.getElementById("aboutLink");
const dialog = document.getElementById("about_dialog");
const addressEl = document.getElementById("about_address");
const copyButton = document.getElementById("about_copy");

let copiedTimer;

// The label follows the language, even while it says "Copied!".
function setCopyLabel(key) {
	copyButton.dataset.i18n = key;
	copyButton.textContent = t(key);
}

async function copyAddress() {
	try {
		await navigator.clipboard.writeText(addressEl.textContent);
	} catch {
		// No clipboard (refused, or an older browser): the address is selected,
		// ready to copy by hand.
		getSelection().selectAllChildren(addressEl);
		return;
	}
	setCopyLabel("about.copied");
	clearTimeout(copiedTimer);
	copiedTimer = setTimeout(() => setCopyLabel("about.copy"), COPIED_FOR);
}

export function initAboutModal() {
	// This page's address, wherever the app is served from.
	addressEl.textContent = location.origin + location.pathname;
	aboutLink.addEventListener("click", (event) => {
		event.preventDefault();
		dialog.showModal();
	});
	copyButton.addEventListener("click", copyAddress);
	closeOnClickOutside(dialog);
}
