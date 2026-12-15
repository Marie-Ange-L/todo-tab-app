// Free notes, saved as you type.

import { load, save } from "../storage.js";

const notesEl = document.getElementById("notes");

export async function initNotes() {
	notesEl.value = await load("notes", "");
	notesEl.addEventListener("input", () => save("notes", notesEl.value));
}
