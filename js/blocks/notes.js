// Free notes, saved as you type and kept up to date in every tab of the app.

import { load, save, onSavedElsewhere } from "../storage.js";

const field = document.getElementById("notes");

// Where a caret at `position` in `before` belongs in `after`: it stays if only
// the text after it changed, and moves along if only the text before it did.
function follow(position, before, after) {
	if (after.startsWith(before.slice(0, position))) return position;
	const rest = before.slice(position);
	return after.endsWith(rest) ? after.length - rest.length : after.length;
}

// Notes saved by another tab. The caret stays where it was if this tab was
// being edited (when coming back to it, for instance).
function showSavedElsewhere(text) {
	const before = field.value;
	if (text === before) return;
	const { selectionStart, selectionEnd, scrollTop } = field;
	field.value = text;
	if (document.activeElement === field) {
		field.setSelectionRange(follow(selectionStart, before, text), follow(selectionEnd, before, text));
	}
	field.scrollTop = scrollTop;
}

export async function initNotes() {
	field.value = await load("notes", "");
	field.addEventListener("input", () => save("notes", field.value));
	onSavedElsewhere("notes", "", showSavedElsewhere);
}
