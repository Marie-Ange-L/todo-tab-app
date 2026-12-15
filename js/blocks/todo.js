// Todo list: check a task, edit it in place, or delete it (with a few seconds
// to undo).

import { load, save } from "../storage.js";
import { t, onLanguageChange } from "../i18n.js";

const listBox = document.getElementById("todo_list");
const listEl = document.getElementById("todo_items");
const template = document.getElementById("todo_item_template");
const form = document.getElementById("todo_form");
const inputEl = document.getElementById("todo_text");
const toast = document.getElementById("todo_toast");
const toastText = document.getElementById("todo_toast_text");
const undoButton = document.getElementById("todo_undo");
const statusEl = document.getElementById("todo_status");

const UNDO_DELAY = 6000;

// { id, text, done }, in display order.
let todos = [];

// The last deletion, while it can be undone: [{ item, index }] by index.
let deleted = null;
let toastMessage = null; // [key, values], to translate it again
let toastTimer = null;

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// Keeps the valid tasks of a saved list and gives each a unique id, so the
// rest of the module can find a task by its id.
function sanitize(list) {
	if (!Array.isArray(list)) return [];
	const ids = new Set();
	return list
		.filter((item) => typeof item?.text === "string" && item.text.trim())
		.map((item) => {
			let id = typeof item.id === "string" && item.id ? item.id : newId();
			if (ids.has(id)) id = newId();
			ids.add(id);
			return { id, text: item.text, done: Boolean(item.done) };
		});
}

function persist() {
	save("todos", todos);
}

function itemOf(element) {
	const id = element.closest(".todo-item").dataset.id;
	return todos.find((item) => item.id === id);
}

function elementOf(item) {
	return [...listEl.children].find((li) => li.dataset.id === item.id);
}

// Read by screen readers (the same text twice in a row is read twice too).
function announce(text) {
	statusEl.textContent = "";
	setTimeout(() => (statusEl.textContent = text), 100);
}

// The buttons name their task for screen readers, and show a short tooltip.
function labelButtons(li, text) {
	for (const [selector, key] of [
		[".todo-edit", "edit"],
		[".todo-delete", "delete"],
	]) {
		const button = li.querySelector(selector);
		button.title = t(`todo.${key}`);
		button.setAttribute("aria-label", t(`todo.${key}Task`, { task: text }));
	}
}

function createItem(item) {
	const li = template.content.firstElementChild.cloneNode(true);
	li.dataset.id = item.id;
	li.classList.toggle("is-done", item.done);

	const check = li.querySelector(".todo-check");
	check.id = `todo-${item.id}`;
	check.checked = item.done;

	const label = li.querySelector(".todo-text");
	label.htmlFor = check.id;
	label.textContent = item.text;

	labelButtons(li, item.text);
	return li;
}

function render() {
	listEl.replaceChildren(...todos.map(createItem));
}

// After a task leaves the list, puts the keyboard focus on the same button of
// the task now in its place (or the one before), or else on the list (not on
// the input, which would open the keyboard on a phone).
function focusNear(position, selector) {
	const items = listEl.children;
	const target = items[Math.min(position, items.length - 1)];
	(target?.querySelector(selector) ?? listBox).focus();
}

function toggleItem(check) {
	const item = itemOf(check);
	item.done = check.checked;
	check.closest(".todo-item").classList.toggle("is-done", item.done);
	persist();
}

// The text becomes a field; Enter or leaving the field saves, Escape cancels.
function editItem(li) {
	const item = itemOf(li);
	const label = li.querySelector(".todo-text");
	const editButton = li.querySelector(".todo-edit");

	const editor = document.createElement("textarea");
	editor.className = "todo-editor";
	editor.rows = 1;
	editor.value = item.text;
	editor.setAttribute("aria-label", t("todo.editField"));

	// Grows with the text, like the label it replaces (scrollHeight leaves out
	// the borders).
	const fit = () => {
		editor.style.height = "auto";
		const borders = editor.offsetHeight - editor.clientHeight;
		editor.style.height = `${editor.scrollHeight + borders}px`;
	};

	let finished = false;
	const finish = (keep) => {
		if (finished) return;
		finished = true;
		const text = editor.value.replace(/\s+/g, " ").trim();
		if (keep && text && text !== item.text) {
			item.text = text;
			label.textContent = text;
			labelButtons(li, text);
			persist();
		}
		li.classList.remove("is-editing");
		label.hidden = false;
		editor.remove();
	};

	editor.addEventListener("input", fit);
	editor.addEventListener("blur", () => finish(true));
	editor.addEventListener("keydown", (event) => {
		if (event.isComposing || !["Enter", "Escape"].includes(event.key)) return;
		event.preventDefault();
		finish(event.key === "Enter");
		editButton.focus();
	});

	li.classList.add("is-editing");
	label.hidden = true;
	label.after(editor);
	fit();
	editor.focus();
	editor.setSelectionRange(editor.value.length, editor.value.length);
}

function deleteItem(li) {
	const item = itemOf(li);
	const index = todos.indexOf(item);
	const position = [...listEl.children].indexOf(li);
	const hadFocus = li.contains(document.activeElement);

	todos.splice(index, 1);
	persist();
	render();
	if (hadFocus) focusNear(position, ".todo-delete");
	offerUndo([{ item, index }], "todo.deleted");
}

// Undo toast
// --------------------------------------------------------------------------

function showToast(key, values = {}) {
	toastMessage = [key, values];
	toastText.textContent = t(key, values);
	toast.hidden = false;
	announce(t(key, values));
	startToastTimer();
}

function hideToast() {
	clearTimeout(toastTimer);
	toast.hidden = true;
	deleted = null;
}

// The toast stays while the pointer or the focus is on it.
function startToastTimer() {
	clearTimeout(toastTimer);
	toastTimer = setTimeout(hideToast, UNDO_DELAY);
}

function offerUndo(entries, key, values) {
	deleted = entries;
	showToast(key, values);
}

function undo() {
	if (!deleted) return;
	const entries = deleted;
	hideToast();

	for (const { item, index } of entries) {
		todos.splice(Math.min(index, todos.length), 0, item);
	}
	persist();
	render();
	elementOf(entries[0].item).querySelector(".todo-check").focus();
	announce(t("todo.restored"));
}

// --------------------------------------------------------------------------

function addItem(event) {
	event.preventDefault();
	const text = inputEl.value.replace(/\s+/g, " ").trim();
	if (!text) return;

	const item = { id: newId(), text, done: false };
	todos.push(item);
	persist();
	render();
	inputEl.value = "";
	elementOf(item).scrollIntoView({ block: "nearest" });
}

export async function initTodo() {
	todos = sanitize(await load("todos", []));
	render();

	form.addEventListener("submit", addItem);

	listEl.addEventListener("change", (event) => {
		if (event.target.matches(".todo-check")) toggleItem(event.target);
	});

	listEl.addEventListener("click", (event) => {
		const button = event.target.closest(".todo-edit, .todo-delete");
		if (!button) return;
		const li = button.closest(".todo-item");
		if (button.matches(".todo-edit")) editItem(li);
		else deleteItem(li);
	});

	undoButton.addEventListener("click", undo);
	toast.addEventListener("pointerenter", () => clearTimeout(toastTimer));
	toast.addEventListener("focusin", () => clearTimeout(toastTimer));
	toast.addEventListener("pointerleave", () => {
		if (!toast.hidden && !toast.contains(document.activeElement)) startToastTimer();
	});
	toast.addEventListener("focusout", (event) => {
		if (!toast.hidden && !toast.contains(event.relatedTarget) && !toast.matches(":hover")) {
			startToastTimer();
		}
	});

	onLanguageChange(() => {
		render();
		if (!toast.hidden) toastText.textContent = t(...toastMessage);
	});
}
