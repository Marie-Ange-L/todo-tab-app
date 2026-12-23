// Header shortcuts: 4 links with a Font Awesome icon. The pencil (or an empty
// slot) opens a dialog to change their name, address and icon.

import { load, save, onSavedElsewhere } from "../storage.js";
import { t, translate, onLanguageChange } from "../i18n.js";
import { ICONS, DEFAULT_ICON, guessIcon } from "./shortcut-icons.js";

// Shown until the user saves their own; their names follow the language.
const DEFAULT_SHORTCUTS = [
	{
		nameKey: "shortcuts.defaults.calendar",
		url: "https://calendar.google.com/",
		icon: "fa-solid fa-calendar-days",
	},
	{
		nameKey: "shortcuts.defaults.gmail",
		url: "https://mail.google.com/",
		icon: "fa-solid fa-envelope",
	},
	{
		nameKey: "shortcuts.defaults.drive",
		url: "https://drive.google.com/",
		icon: "fa-brands fa-google-drive",
	},
	{
		nameKey: "shortcuts.defaults.clockify",
		url: "https://app.clockify.me/",
		icon: "fa-solid fa-stopwatch",
	},
];
const SLOTS = DEFAULT_SHORTCUTS.length;

const gridEl = document.getElementById("shortcuts_grid");
const editButton = document.getElementById("shortcuts_edit");
const dialog = document.getElementById("shortcuts_dialog");
const form = document.getElementById("shortcuts_form");
const rowsEl = document.getElementById("shortcut_rows");
const rowTemplate = document.getElementById("shortcut_row_template");
const picker = document.getElementById("icon_picker");

// Saved shortcuts: an entry per slot, null for an empty slot. null as a
// whole means the user kept the defaults.
let shortcuts = null;
let pickerRow = null; // the form row whose icon is being chosen

const currentShortcuts = () => shortcuts ?? DEFAULT_SHORTCUTS;
const nameOf = (shortcut) => shortcut.name ?? t(shortcut.nameKey);

// Adds https:// when the scheme is missing. Returns null unless the result is
// a web address: other schemes (javascript:, data:…) would run on click.
function normalizeUrl(text) {
	const value = text.trim();
	if (!value) return null;
	try {
		const url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(value) ? value : `https://${value}`);
		const isWeb = url.protocol === "https:" || url.protocol === "http:";
		const hasDomain = url.hostname.includes(".") || url.hostname === "localhost";
		return isWeb && hasDomain && !url.username ? url.href : null;
	} catch {
		return null;
	}
}

function iconElement(icon) {
	const element = document.createElement("i");
	element.className = icon;
	element.setAttribute("aria-hidden", "true");
	return element;
}

/* Grid
   ========================================================================== */

function renderGrid() {
	const slots = currentShortcuts().map((shortcut) => {
		if (!shortcut) {
			const button = document.createElement("button");
			button.type = "button";
			button.className = "shortcut shortcut-empty";
			button.title = t("shortcuts.add");
			button.setAttribute("aria-label", t("shortcuts.add"));
			button.append(iconElement("fa-solid fa-plus"));
			button.addEventListener("click", openDialog);
			return button;
		}
		const link = document.createElement("a");
		const label = t("shortcuts.open", { name: nameOf(shortcut) });
		link.className = "shortcut";
		link.href = shortcut.url;
		link.target = "_blank";
		link.rel = "noopener";
		link.title = label;
		link.setAttribute("aria-label", label);
		link.append(iconElement(shortcut.icon));
		return link;
	});
	gridEl.replaceChildren(...slots);
}

/* Dialog form
   ========================================================================== */

const rows = () => [...rowsEl.children];
const field = (row, name) => row.querySelector(`[name="${name}"]`);
const iconButton = (row) => row.querySelector(".shortcut-icon-button");

function setRowIcon(row, icon) {
	row.dataset.icon = icon;
	iconButton(row).replaceChildren(iconElement(icon));
}

// The legends say "Shortcut 1"… for screen readers.
function labelRows() {
	rows().forEach((row, index) => {
		row.querySelector("legend").textContent = t("shortcuts.slot", { number: index + 1 });
	});
}

function createRows() {
	for (let index = 0; index < SLOTS; index++) {
		const row = rowTemplate.content.firstElementChild.cloneNode(true);
		rowsEl.append(row);

		iconButton(row).addEventListener("click", () => {
			if (pickerRow === row) closePicker();
			else openPicker(row);
		});

		// The icon follows the address, unless the user picked one: then the
		// current icon is no longer the one suggested for the address.
		const urlInput = field(row, "url");
		urlInput.addEventListener("input", () => {
			urlInput.setCustomValidity("");
			const suggested = guessIcon(normalizeUrl(urlInput.value));
			if (row.dataset.icon === row.dataset.suggested) setRowIcon(row, suggested);
			row.dataset.suggested = suggested;
		});
	}
	translate(rowsEl);
	labelRows();
}

function fillForm(list) {
	closePicker();
	rows().forEach((row, index) => {
		const shortcut = list[index];
		const urlInput = field(row, "url");
		field(row, "name").value = shortcut ? nameOf(shortcut) : "";
		urlInput.value = shortcut?.url ?? "";
		urlInput.setCustomValidity("");
		setRowIcon(row, shortcut?.icon ?? DEFAULT_ICON);
		row.dataset.suggested = guessIcon(shortcut?.url ?? null);
	});
}

// Reads the form. Returns null, and shows the error, if an address is invalid.
function readForm() {
	const list = [];
	for (const row of rows()) {
		const urlInput = field(row, "url");
		if (!urlInput.value.trim()) {
			list.push(null);
			continue;
		}
		const url = normalizeUrl(urlInput.value);
		if (!url) {
			urlInput.setCustomValidity(t("shortcuts.invalidUrl"));
			urlInput.reportValidity();
			return null;
		}
		const name = field(row, "name").value.trim() || new URL(url).hostname.replace(/^www\./, "");
		list.push({ name, url, icon: row.dataset.icon });
	}
	return list;
}

function openDialog() {
	fillForm(currentShortcuts());
	dialog.showModal();
	field(rows()[0], "name").focus();
}

/* Icon picker
   ========================================================================== */

function buildPicker() {
	const choices = ICONS.map(({ icon, label, name }) => {
		const button = document.createElement("button");
		button.type = "button";
		button.className = "icon-choice";
		button.dataset.icon = icon;
		if (label) {
			const key = `shortcuts.icons.${label}`;
			button.dataset.i18nAttr = `title: ${key}, aria-label: ${key}`;
		} else {
			button.title = name;
			button.setAttribute("aria-label", name);
		}
		button.append(iconElement(icon));
		button.addEventListener("click", () => {
			const row = pickerRow;
			setRowIcon(row, icon);
			closePicker();
			iconButton(row).focus();
		});
		return button;
	});
	picker.replaceChildren(...choices);
	translate(picker);
}

// The picker opens inside the row, under its fields.
function openPicker(row) {
	closePicker();
	pickerRow = row;
	row.append(picker);
	picker.hidden = false;
	iconButton(row).setAttribute("aria-expanded", "true");

	let selected = null;
	for (const choice of picker.children) {
		const isCurrent = choice.dataset.icon === row.dataset.icon;
		choice.setAttribute("aria-pressed", isCurrent);
		if (isCurrent) selected = choice;
	}
	(selected ?? picker.firstElementChild).focus();
}

function closePicker() {
	if (!pickerRow) return;
	iconButton(pickerRow).setAttribute("aria-expanded", "false");
	picker.hidden = true;
	pickerRow = null;
}

/* Init
   ========================================================================== */

// Saved shortcuts, or null for the default ones.
const fromSaved = (saved) => (Array.isArray(saved) && saved.length === SLOTS ? saved : null);

export async function initShortcuts() {
	shortcuts = fromSaved(await load("shortcuts", null));
	renderGrid();
	createRows();
	buildPicker();

	editButton.addEventListener("click", openDialog);

	form.addEventListener("submit", (event) => {
		event.preventDefault();
		const list = readForm();
		if (!list) return;
		shortcuts = list;
		save("shortcuts", shortcuts);
		renderGrid();
		dialog.close();
	});
	document.getElementById("shortcuts_reset").addEventListener("click", () => {
		fillForm(DEFAULT_SHORTCUTS);
	});
	document.getElementById("shortcuts_cancel").addEventListener("click", () => {
		dialog.close();
	});

	// Escape closes the icon picker first, then the dialog.
	dialog.addEventListener("cancel", (event) => {
		if (!pickerRow) return;
		event.preventDefault();
		const row = pickerRow;
		closePicker();
		iconButton(row).focus();
	});

	// A click on the backdrop closes the dialog. It must start there too, so
	// that selecting text and releasing the mouse outside doesn't close it.
	const isOutside = (event) => {
		const box = dialog.getBoundingClientRect();
		return (
			event.target === dialog &&
			(event.clientX < box.left ||
				event.clientX > box.right ||
				event.clientY < box.top ||
				event.clientY > box.bottom)
		);
	};
	let pressedOutside = false;
	dialog.addEventListener("pointerdown", (event) => {
		pressedOutside = isOutside(event);
	});
	dialog.addEventListener("click", (event) => {
		if (pressedOutside && isOutside(event)) dialog.close();
		pressedOutside = false;
	});

	onLanguageChange(() => {
		renderGrid();
		labelRows();
	});

	// Shortcuts saved by another tab. An open dialog keeps its draft: saving it
	// is the latest choice.
	onSavedElsewhere("shortcuts", null, (saved) => {
		shortcuts = fromSaved(saved);
		renderGrid();
	});
}
