// Daily tracker: habits to check (their emoji is the check box), a progress
// bar and a message. Everything is unchecked again at midnight.
// The pencil opens an edit mode, where habits are renamed, given an emoji,
// reordered, added (7 at most) or deleted. The changes are saved, or dropped,
// all together.

import { load, save, onSavedElsewhere } from "../storage.js";
import { t, onLanguageChange } from "../i18n.js";
import { onDayChange } from "../clock.js";
import { makeSortable } from "../sortable.js";

const MAX_HABITS = 7; // as many as fit in the card on a 1280x720 screen
const NEW_HABIT_EMOJI = "✨";

// Shown until the user changes them. Their names follow the language until
// they are renamed.
const DEFAULT_HABITS = [
	{ id: "water", nameKey: "tracker.habits.water", emoji: "💧" },
	{ id: "work", nameKey: "tracker.habits.work", emoji: "🎯" },
	{ id: "read", nameKey: "tracker.habits.read", emoji: "📖" },
	{ id: "yoga", nameKey: "tracker.habits.yoga", emoji: "🧘‍♀️" },
	{ id: "learn", nameKey: "tracker.habits.learn", emoji: "💡" },
	{ id: "walk", nameKey: "tracker.habits.walk", emoji: "🚶‍♀️" },
	{ id: "journal", nameKey: "tracker.habits.journal", emoji: "✍️" },
];

// The emojis to choose from, by theme, 6 per line. Screen readers read their
// names.
const EMOJIS = [
	"💧", "☕", "🍵", "🥛", "🍎", "🍓",
	"🥦", "🥗", "🥑", "🍳", "🍽️", "💊",
	"😴", "🌙", "⏰", "🛀", "🚿", "🦷",
	"🚶‍♀️", "🏃‍♀️", "🚴‍♀️", "🏋️‍♀️", "🤸‍♀️", "🧘‍♀️",
	"🏊‍♀️", "💃", "⚽", "🎾", "🧗‍♀️", "🥾",
	"🌳", "🌱", "🌻", "☀️", "🌈", "🐶",
	"📖", "📚", "✍️", "📝", "📓", "💡",
	"🧠", "🎯", "💻", "📅", "✅", "🗣️",
	"🎨", "🎸", "🎹", "🎧", "📷", "🧩",
	"🧹", "🧺", "🧽", "🛒", "🌵", "🐱",
	"📞", "💌", "🤗", "❤️", "🙏", "😊",
	"💰", "📵", "🌍", "⭐", "🔥", "✨",
];

const editButton = document.getElementById("tracker_edit");
const view = document.getElementById("tracker_view");
const listEl = document.getElementById("habit_list");
const emptyEl = document.getElementById("tracker_empty");
const progressArea = document.getElementById("tracker_progress");
const progressEl = document.getElementById("progress_bar");
const messageEl = document.getElementById("progress_message");
const form = document.getElementById("tracker_form");
const rowsEl = document.getElementById("habit_rows");
const addButton = document.getElementById("habit_add");
const limitEl = document.getElementById("habit_limit");
const picker = document.getElementById("emoji_picker");
const statusEl = document.getElementById("tracker_status");
const habitTemplate = document.getElementById("habit_template");
const rowTemplate = document.getElementById("habit_row_template");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

// { day, habits: [{ id, emoji, name or nameKey, done }] }
let data;
let pickerRow = null; // the edit row whose emoji is being chosen

const today = () => new Date().toDateString();
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const nameOf = (habit) => habit.name ?? t(habit.nameKey);

// Saved data in the current shape, or in the first version's (five fixed
// habits, the checked ones in checkboxStates, the day as a locale string).
function fromSaved(saved) {
	if (Array.isArray(saved?.habits)) {
		const keys = new Set(DEFAULT_HABITS.map((habit) => habit.nameKey));
		const ids = new Set();
		const habits = saved.habits
			.filter(
				(habit) =>
					typeof habit?.id === "string" &&
					typeof habit.emoji === "string" &&
					(typeof habit.name === "string" || keys.has(habit.nameKey)),
			)
			.map((habit) => {
				const id = ids.has(habit.id) ? newId() : habit.id;
				ids.add(id);
				return { ...habit, id, done: habit.done === true };
			})
			.slice(0, MAX_HABITS);
		return { day: saved.day, habits };
	}
	const states = saved?.checkboxStates ?? {};
	const sameDay = saved?.resetDay === new Date().toLocaleDateString();
	return {
		day: today(),
		habits: DEFAULT_HABITS.map((habit) => ({ ...habit, done: sameDay && states[habit.id] === true })),
	};
}

/* Habits and progress
   ========================================================================== */

function renderView() {
	const items = data.habits.map((habit) => {
		const item = habitTemplate.content.firstElementChild.cloneNode(true);
		const check = item.querySelector(".habit-check");
		const icon = item.querySelector(".habit-icon");
		check.checked = habit.done;
		check.addEventListener("change", () => {
			habit.done = check.checked;
			save("tracker", data);
			updateProgress();
			if (habit.done && !reducedMotion.matches) {
				icon.animate([{ scale: 1.3 }, { scale: 1 }], { duration: 300, easing: "ease-out" });
			}
		});
		icon.textContent = habit.emoji;
		item.querySelector(".habit-name").textContent = nameOf(habit);
		return item;
	});
	listEl.replaceChildren(...items);
	emptyEl.hidden = items.length > 0;
	progressArea.hidden = items.length === 0;
	updateProgress();
}

// One message per number of checked habits, for the full list: none, the
// first one… one left ("Almost there!"), all. With fewer habits, the steps in
// between skip some messages, so that none comes twice in a row.
function progressMessage(done, total) {
	const messages = t("tracker.progress");
	const last = messages.length - 1;
	if (done === 0) return messages[0];
	if (done === total) return messages[last];
	if (total === 2) return messages[last - 1];
	// From "Great start!" (1) to "Almost there!" (last - 1).
	const left = total - 1 - done;
	return messages[last - 1 - Math.round((left * (last - 2)) / (total - 2))];
}

function updateProgress() {
	const total = data.habits.length;
	const done = data.habits.filter((habit) => habit.done).length;
	progressEl.style.width = total ? `${(done / total) * 100}%` : "0";
	messageEl.textContent = progressMessage(done, total);
}

// At midnight, or when the page shows again after it. Another tab may have
// started the day already, and checked habits since: they are kept.
async function checkNewDay() {
	data = fromSaved(await load("tracker", null));
	if (data.day !== today()) startNewDay();
	else renderView();
}

function uncheckAll() {
	data.day = today();
	data.habits.forEach((habit) => {
		habit.done = false;
	});
}

function startNewDay() {
	uncheckAll();
	save("tracker", data);
	renderView();
}

/* Edit mode
   ========================================================================== */

const rows = () => [...rowsEl.children];
const field = (row) => row.querySelector(".habit-field");
const emojiButton = (row) => row.querySelector(".habit-emoji");

function setRowEmoji(row, emoji) {
	row.dataset.emoji = emoji;
	emojiButton(row).textContent = emoji;
}

// The buttons name their habit ("Delete “Drink enough water”").
function labelRow(row) {
	const habit = field(row).value.trim() || t("tracker.newHabit");
	const label = (button, key) => {
		button.title = t(key, { habit });
		button.setAttribute("aria-label", button.title);
	};
	label(row.querySelector(".habit-delete"), "tracker.deleteHabit");
	label(row.querySelector(".habit-handle"), "tracker.moveHabit");
	emojiButton(row).title = t("tracker.chooseEmoji");
	field(row).placeholder = t("tracker.newHabit");
}

// state: { id, nameKey, original, emoji, text }. A default habit keeps its
// key while its text is the one it was shown with, so it still follows the
// language.
function createRow(state) {
	const row = rowTemplate.content.firstElementChild.cloneNode(true);
	row.dataset.id = state.id ?? "";
	if (state.nameKey) {
		row.dataset.key = state.nameKey;
		row.dataset.original = state.original;
	}
	field(row).value = state.text;
	setRowEmoji(row, state.emoji);
	labelRow(row);
	return row;
}

const rowState = (row) => ({
	id: row.dataset.id,
	nameKey: row.dataset.key,
	original: row.dataset.original,
	emoji: row.dataset.emoji,
	text: field(row).value,
});

function showRows(list) {
	rowsEl.replaceChildren(...list);
	const full = list.length >= MAX_HABITS;
	addButton.hidden = full;
	limitEl.hidden = !full;
}

const rowsFor = (habits) =>
	habits.map((habit) => {
		const text = nameOf(habit);
		return createRow({ ...habit, original: text, text });
	});

function openEditor() {
	const list = rowsFor(data.habits);
	view.hidden = true;
	editButton.hidden = true;
	form.hidden = false;
	showRows(list);
	// Not the text field: it would open the keyboard on a phone.
	(list[0] ? emojiButton(list[0]) : addButton).focus();
}

// Puts the default habits in the draft (saved with the Save button).
function resetRows() {
	closePicker();
	showRows(rowsFor(DEFAULT_HABITS));
}

function closeEditor() {
	closePicker();
	form.hidden = true;
	view.hidden = false;
	editButton.hidden = false;
	rowsEl.replaceChildren();
	editButton.focus();
}

// Empty habits are dropped. A habit keeps its check when it is renamed.
function saveEditor() {
	const before = new Map(data.habits.map((habit) => [habit.id, habit]));
	data.habits = rows().flatMap((row) => {
		const { id, nameKey, original, emoji, text } = rowState(row);
		const name = text.trim().replace(/\s+/g, " ");
		if (!name) return [];
		const old = before.get(id);
		const habit = { id: old ? id : newId(), emoji, done: old?.done ?? false };
		if (nameKey && name === original) habit.nameKey = nameKey;
		else habit.name = name;
		return [habit];
	});
	save("tracker", data);
	renderView();
	closeEditor();
}

function addRow() {
	if (rows().length >= MAX_HABITS) return;
	const row = createRow({ emoji: NEW_HABIT_EMOJI, text: "" });
	showRows([...rows(), row]);
	field(row).focus();
}

function deleteRow(row) {
	if (row === pickerRow) closePicker();
	const next = row.nextElementSibling ?? row.previousElementSibling;
	showRows(rows().filter((other) => other !== row));
	(next ? next.querySelector(".habit-delete") : addButton).focus();
}

// The rows are created again: js/sortable.js has moved the old ones on screen.
function moveRow(from, to) {
	closePicker();
	const states = rows().map(rowState);
	states.splice(to, 0, ...states.splice(from, 1));
	const list = states.map(createRow);
	showRows(list);
	list[to].querySelector(".habit-handle").focus();
	statusEl.textContent = t("tracker.moved", { position: to + 1, total: list.length });
}

/* Emoji picker
   ========================================================================== */

function buildPicker() {
	const choices = EMOJIS.map((emoji) => {
		const button = document.createElement("button");
		button.type = "button";
		button.className = "icon-choice";
		button.textContent = emoji;
		button.addEventListener("click", () => {
			const row = pickerRow;
			setRowEmoji(row, emoji);
			closePicker();
			emojiButton(row).focus();
		});
		return button;
	});
	picker.replaceChildren(...choices);
}

// The picker opens inside the row, under its field.
function openPicker(row) {
	closePicker();
	pickerRow = row;
	row.append(picker);
	picker.hidden = false;
	picker.scrollIntoView({ block: "nearest" });
	emojiButton(row).setAttribute("aria-expanded", "true");

	let selected = null;
	for (const choice of picker.children) {
		const isCurrent = choice.textContent === row.dataset.emoji;
		choice.setAttribute("aria-pressed", isCurrent);
		if (isCurrent) selected = choice;
	}
	(selected ?? picker.firstElementChild).focus();
}

// Back out of the row, which may be deleted or created again.
function closePicker() {
	if (!pickerRow) return;
	emojiButton(pickerRow).setAttribute("aria-expanded", "false");
	picker.hidden = true;
	rowsEl.after(picker);
	pickerRow = null;
}

/* Init
   ========================================================================== */

export async function initTracker() {
	const saved = await load("tracker", null);
	data = fromSaved(saved);
	if (data.day !== today()) {
		startNewDay();
	} else {
		if (!Array.isArray(saved?.habits)) save("tracker", data); // converted
		renderView();
	}
	limitEl.textContent = t("tracker.limit", { max: MAX_HABITS });
	buildPicker();

	editButton.addEventListener("click", openEditor);
	addButton.addEventListener("click", addRow);
	document.getElementById("tracker_reset").addEventListener("click", resetRows);
	document.getElementById("tracker_cancel").addEventListener("click", closeEditor);
	form.addEventListener("submit", (event) => {
		event.preventDefault();
		saveEditor();
	});

	rowsEl.addEventListener("click", (event) => {
		const row = event.target.closest(".habit-row");
		if (!row) return;
		if (event.target.closest(".habit-delete")) deleteRow(row);
		else if (event.target.closest(".habit-emoji")) {
			if (pickerRow === row) closePicker();
			else openPicker(row);
		}
	});
	rowsEl.addEventListener("input", (event) => {
		if (event.target.matches(".habit-field")) labelRow(event.target.closest(".habit-row"));
	});
	makeSortable(rowsEl, { handle: ".habit-handle", onMove: moveRow });

	// Escape closes the emoji picker first, then drops the changes, unless it
	// cancels a drag. (Enter in a field saves, as in any form.)
	form.addEventListener("keydown", (event) => {
		if (event.key !== "Escape" || rowsEl.classList.contains("is-sorting")) return;
		event.preventDefault();
		if (pickerRow) {
			const row = pickerRow;
			closePicker();
			emojiButton(row).focus();
		} else {
			closeEditor();
		}
	});

	onDayChange(checkNewDay);
	// Habits saved by another tab. Saved on another day, they show unchecked,
	// but are not saved back: tabs must not overwrite each other. An open edit
	// mode keeps its draft; saving it keeps the checks made meanwhile.
	onSavedElsewhere("tracker", null, (saved) => {
		data = fromSaved(saved);
		if (data.day !== today()) uncheckAll();
		renderView();
	});
	onLanguageChange(() => {
		renderView();
		limitEl.textContent = t("tracker.limit", { max: MAX_HABITS });
		rows().forEach(labelRow);
	});
}
