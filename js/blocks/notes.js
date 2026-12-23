// Free notes, saved as you type and kept up to date in every tab of the app.
//
// While the notes are not being edited, their web addresses are links: the
// text is drawn a second time over the field (#notes_view), at the same size
// and place, and only its links catch the pointer. A click anywhere else goes
// through to the field, which puts the caret there.

import { load, save, onSavedElsewhere } from "../storage.js";

const field = document.getElementById("notes");
const view = document.getElementById("notes_view");

// Addresses starting with http(s):// or www., up to a space.
const ADDRESS = /\b(?:https?:\/\/|www\.)[^\s<>]+/gi;
const ENDS_SENTENCE = /[.,;:!?'"»…]/;

// Drops the punctuation that ends the sentence rather than the address, as in
// "(see www.example.com)." A closing bracket stays if the address opened it.
function trimAddress(address) {
	let end = address.length;
	while (end > 0) {
		const char = address[end - 1];
		const part = address.slice(0, end);
		const unopened = char === ")" && part.split("(").length < part.split(")").length;
		if (!ENDS_SENTENCE.test(char) && !unopened) break;
		end--;
	}
	return address.slice(0, end);
}

function createLink(address) {
	const href = /^www\./i.test(address) ? `https://${address}` : address;
	if (!URL.canParse(href)) return null;
	const link = document.createElement("a");
	link.href = href;
	link.target = "_blank";
	link.tabIndex = -1; // the view is for the pointer; the text is in the field
	link.textContent = address;
	return link;
}

function render() {
	const text = field.value;
	const nodes = [];
	let start = 0;
	for (const match of text.matchAll(ADDRESS)) {
		const address = trimAddress(match[0]);
		const link = createLink(address);
		if (!link) continue;
		nodes.push(text.slice(start, match.index), link);
		start = match.index + address.length;
	}
	// The extra character keeps a last empty line, as the field does.
	view.replaceChildren(...nodes, text.slice(start), "\u200b");
	fitView();
}

// The view leaves room for the field's scrollbar, which shows when the notes
// are longer than the card, and follows the field's scrolling.
function fitView() {
	view.style.setProperty("--notes-scrollbar", `${field.offsetWidth - field.clientWidth}px`);
	view.scrollTop = field.scrollTop;
}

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
	render();
}

export async function initNotes() {
	field.value = await load("notes", "");
	render();

	field.addEventListener("input", () => {
		save("notes", field.value);
		render();
	});
	field.addEventListener("scroll", () => {
		view.scrollTop = field.scrollTop;
	});
	new ResizeObserver(fitView).observe(field);
	// Over a link, the wheel scrolls the notes too, not the page.
	view.addEventListener(
		"wheel",
		(event) => {
			if (field.scrollHeight <= field.clientHeight) return;
			event.preventDefault();
			const lineHeight = parseFloat(getComputedStyle(field).lineHeight);
			field.scrollTop += event.deltaMode === WheelEvent.DOM_DELTA_LINE ? event.deltaY * lineHeight : event.deltaY;
		},
		{ passive: false },
	);
	onSavedElsewhere("notes", "", showSavedElsewhere);
}
