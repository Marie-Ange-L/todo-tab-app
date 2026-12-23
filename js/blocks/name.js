// Editable name in the title. While it is empty, CSS shows the placeholder
// ("there" / "toi") from the data-placeholder attributes, set by i18n. It follows
// the changes made in the app's other tabs.

import { load, save, onSavedElsewhere } from "../storage.js";
import { onLanguageChange } from "../i18n.js";

const NAME_MAX_LENGTH = 30;
const TITLE_MIN_FONT_SIZE = 24; // px

const nameEl = document.getElementById("name");
const titleEl = nameEl.closest("h1");
const editButton = document.getElementById("name_edit");

function placeCaretAtEnd(element) {
	const range = document.createRange();
	range.selectNodeContents(element);
	range.collapse(false);
	const selection = window.getSelection();
	selection.removeAllRanges();
	selection.addRange(range);
}

// Shrinks the title so "Hello <name>" stays on one line. If it still
// overflows at the minimum size, the title wraps instead.
function fitTitle() {
	titleEl.style.fontSize = ""; // back to the size set in the CSS
	titleEl.style.whiteSpace = "nowrap";
	let size = parseFloat(getComputedStyle(titleEl).fontSize);
	// A few passes: the text scales with the font size, the pencil's margin doesn't.
	while (titleEl.scrollWidth > titleEl.clientWidth && size > TITLE_MIN_FONT_SIZE) {
		size = Math.max(
			TITLE_MIN_FONT_SIZE,
			Math.floor((size * titleEl.clientWidth) / titleEl.scrollWidth)
		);
		titleEl.style.fontSize = `${size}px`;
	}
	if (titleEl.scrollWidth > titleEl.clientWidth) {
		titleEl.style.whiteSpace = "";
	}
}

export async function initName() {
	// Browsers without "plaintext-only" support fall back to regular editing.
	if (nameEl.contentEditable !== "plaintext-only") {
		nameEl.contentEditable = "true";
	}

	nameEl.textContent = await load("name", "");
	fitTitle();

	nameEl.addEventListener("input", (e) => {
		if (!e.isComposing && nameEl.textContent.length > NAME_MAX_LENGTH) {
			nameEl.textContent = nameEl.textContent.slice(0, NAME_MAX_LENGTH);
			placeCaretAtEnd(nameEl);
		}
		const name = nameEl.textContent.trim();
		if (!name) {
			nameEl.textContent = ""; // removes leftover <br> so the placeholder shows again
		}
		save("name", name);
		fitTitle();
	});

	nameEl.addEventListener("keydown", (e) => {
		if (e.key === "Enter") {
			e.preventDefault();
			nameEl.blur();
		}
	});

	// The placeholder text changes on focus and blur, so its width does too.
	nameEl.addEventListener("focus", fitTitle);
	nameEl.addEventListener("blur", fitTitle);
	window.addEventListener("resize", fitTitle);
	document.fonts.ready.then(fitTitle); // the title font changes the measured width
	onLanguageChange(fitTitle); // "Hello" and "Salut" don't have the same width

	onSavedElsewhere("name", "", (name) => {
		if (name === nameEl.textContent.trim()) return;
		nameEl.textContent = name;
		if (document.activeElement === nameEl) placeCaretAtEnd(nameEl);
		fitTitle();
	});

	// The pencil focuses the name with the caret at the end, ready to type.
	editButton.addEventListener("click", () => {
		nameEl.focus();
		placeCaretAtEnd(nameEl);
	});
}
