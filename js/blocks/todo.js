// Todo list: check a task, edit it in place, drag it to reorder, or delete it
// (with a few seconds to undo). Done tasks go below the others, where they
// can be cleared at once. The list follows the changes made in the app's other
// tabs.

import { load, save, onSavedElsewhere } from "../storage.js";
import { t, onLanguageChange } from "../i18n.js";
import { makeSortable } from "../sortable.js";
import { celebrate } from "../celebrate.js";

const listBox = document.getElementById("todo_list");
const pendingList = document.getElementById("todo_pending");
const doneList = document.getElementById("todo_done");
const doneHeading = document.getElementById("todo_done_heading");
const doneLabel = document.getElementById("todo_done_label");
const clearButton = document.getElementById("todo_clear");
const template = document.getElementById("todo_item_template");
const form = document.getElementById("todo_form");
const inputEl = document.getElementById("todo_text");
const toast = document.getElementById("todo_toast");
const toastText = document.getElementById("todo_toast_text");
const undoButton = document.getElementById("todo_undo");
const statusEl = document.getElementById("todo_status");

const UNDO_DELAY = 6000;
const CHECK_PAUSE = 500; // ms a checked task waits before going down
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

// { id, text, done }: the tasks to do, then the done ones, in display order.
let todos = [];

// The last deletion, while it can be undone: [{ item, index }] by index.
let deleted = null;
let toastMessage = null; // [key, values], to translate it again
let toastTimer = null;

// A list saved by another tab while a task was being edited: shown once the
// edit is over.
let renderAfterEdit = false;

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const isDone = (item) => item.done;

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

// Puts the tasks to do first, each group keeping its order.
function sortByState(list) {
	return [...list.filter((item) => !item.done), ...list.filter(isDone)];
}

// Where the done tasks start. A task checked goes there (top of the done
// ones), and so does a task unchecked or added (bottom of the ones to do):
// either way it moves as little as possible.
function boundary() {
	const index = todos.findIndex(isDone);
	return index === -1 ? todos.length : index;
}

function persist() {
	save("todos", todos);
}

const allItems = () => [...pendingList.children, ...doneList.children];

function itemOf(element) {
	const id = element.closest(".todo-item").dataset.id;
	return todos.find((item) => item.id === id);
}

function elementOf(item) {
	return allItems().find((li) => li.dataset.id === item.id);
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
		[".todo-handle", "move"],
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

// Where each task (and the done heading) is on screen, by id.
function positions() {
	const tops = new Map(allItems().map((li) => [li.dataset.id, li.getBoundingClientRect().top]));
	if (!doneHeading.hidden) tops.set("heading", doneHeading.getBoundingClientRect().top);
	return tops;
}

// pause: how long the tasks stay where they were before sliding (ms).
function render({ pause = 0 } = {}) {
	const before = positions();

	pendingList.replaceChildren(...todos.filter((item) => !item.done).map(createItem));
	doneList.replaceChildren(...todos.filter(isDone).map(createItem));
	doneHeading.hidden = doneList.children.length === 0;
	doneLabel.textContent = t("todo.doneCount", { count: doneList.children.length });

	slideToPlace(before, pause);
}

// The list is already in its new order: tasks that changed place are drawn at
// their old one, then slide to the new one, so the eye can follow. Clicks
// reach what is drawn, so the pause is safe to click through.
function slideToPlace(before, pause) {
	if (reducedMotion.matches) return;
	const timing = { duration: 250, delay: pause, easing: "ease-out", fill: "backwards" };
	const slide = (element, top) => {
		const offset = top === undefined ? 0 : top - element.getBoundingClientRect().top;
		if (Math.abs(offset) >= 1) element.animate([{ translate: `0 ${offset}px` }, { translate: "0 0" }], timing);
	};

	allItems().forEach((li) => slide(li, before.get(li.dataset.id)));
	if (doneHeading.hidden) return;
	if (before.has("heading")) slide(doneHeading, before.get("heading"));
	else doneHeading.animate([{ opacity: 0 }, { opacity: 1 }], timing); // first done task
}

// After a task leaves a list, puts the keyboard focus on the same control of
// the task now in its place (or the one before), or else on the fallback.
function focusNear(list, position, selector, fallback = listBox) {
	const items = list.children;
	const target = items[Math.min(position, items.length - 1)];
	(target?.querySelector(selector) ?? fallback).focus();
}

function toggleItem(check) {
	const item = itemOf(check);
	const li = check.closest(".todo-item");
	const list = li.parentElement;
	const position = [...list.children].indexOf(li);
	const hadFocus = li.contains(document.activeElement);
	const checkedAt = check.getBoundingClientRect(); // before the task moves

	todos.splice(todos.indexOf(item), 1);
	item.done = check.checked;
	todos.splice(boundary(), 0, item);
	persist();
	// A checked task stays a moment, while an emoji pops out of its check.
	render({ pause: item.done ? CHECK_PAUSE : 0 });
	if (item.done) celebrate(checkedAt);

	// The focus stays where the task was, to check the next one.
	if (hadFocus) {
		focusNear(list, position, ".todo-check", elementOf(item).querySelector(".todo-check"));
	}
	announce(t(item.done ? "todo.doneTask" : "todo.pendingTask", { task: item.text }));
}

// The text becomes a field; Enter or leaving the field saves, Escape cancels.
function editItem(li) {
	const item = itemOf(li);
	const label = li.querySelector(".todo-text");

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
		// The task as saved now: another tab may have changed the list, or
		// deleted the task, in the meantime.
		const current = todos.find((task) => task.id === item.id);
		if (keep && current && text && text !== current.text) {
			current.text = text;
			label.textContent = text;
			labelButtons(li, text);
			persist();
		}
		li.classList.remove("is-editing");
		label.hidden = false;
		editor.remove();
		if (renderAfterEdit) {
			renderAfterEdit = false;
			render();
		}
	};

	editor.addEventListener("input", fit);
	editor.addEventListener("blur", () => finish(true));
	editor.addEventListener("keydown", (event) => {
		if (event.isComposing || !["Enter", "Escape"].includes(event.key)) return;
		event.preventDefault();
		finish(event.key === "Enter");
		(elementOf(item)?.querySelector(".todo-edit") ?? listBox).focus();
	});

	li.classList.add("is-editing");
	label.hidden = true;
	label.after(editor);
	fit();
	editor.focus();
	editor.setSelectionRange(editor.value.length, editor.value.length);
}

// Dropped (or moved with the arrow keys) inside its group: from and to are
// indexes in that group.
function moveItem(list, from, to) {
	const start = list === doneList ? pendingList.children.length : 0;
	const hadFocus = list.contains(document.activeElement);

	const [item] = todos.splice(start + from, 1);
	todos.splice(start + to, 0, item);
	persist();
	render();
	if (hadFocus) elementOf(item).querySelector(".todo-handle").focus();
	announce(t("todo.moved", { position: to + 1, total: list.children.length }));
}

function deleteItem(li) {
	const item = itemOf(li);
	const index = todos.indexOf(item);
	const list = li.parentElement;
	const position = [...list.children].indexOf(li);
	const hadFocus = li.contains(document.activeElement);

	todos.splice(index, 1);
	persist();
	render();
	if (hadFocus) focusNear(list, position, ".todo-delete");
	offerUndo([{ item, index }], "todo.deleted");
}

function clearDone() {
	const entries = todos.map((item, index) => ({ item, index })).filter(({ item }) => item.done);
	if (!entries.length) return;
	const hadFocus = clearButton.contains(document.activeElement);

	todos = todos.filter((item) => !item.done);
	persist();
	render();
	if (hadFocus) listBox.focus();
	if (entries.length === 1) offerUndo(entries, "todo.deleted");
	else offerUndo(entries, "todo.deletedMany", { count: entries.length });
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
		if (todos.some((task) => task.id === item.id)) continue; // restored in another tab
		todos.splice(Math.min(index, todos.length), 0, item);
	}
	// Tasks checked or unchecked in the meantime can leave a restored one in
	// the wrong group.
	todos = sortByState(todos);
	persist();
	render();
	elementOf(entries[0].item).querySelector(".todo-check").focus();
	announce(t(entries.length > 1 ? "todo.restoredMany" : "todo.restored"));
}

// --------------------------------------------------------------------------

// A list saved by another tab. No emoji pops for the tasks checked there.
function showSavedElsewhere(list) {
	todos = sortByState(sanitize(list));
	if (listBox.querySelector(".todo-editor")) renderAfterEdit = true;
	else render();
}

function addItem(event) {
	event.preventDefault();
	const text = inputEl.value.replace(/\s+/g, " ").trim();
	if (!text) return;

	const item = { id: newId(), text, done: false };
	todos.splice(boundary(), 0, item);
	persist();
	render();
	inputEl.value = "";
	elementOf(item).scrollIntoView({ block: "nearest" });
}

export async function initTodo() {
	todos = sortByState(sanitize(await load("todos", [])));
	render();

	form.addEventListener("submit", addItem);
	clearButton.addEventListener("click", clearDone);

	for (const list of [pendingList, doneList]) {
		makeSortable(list, {
			handle: ".todo-handle",
			onMove: (from, to) => moveItem(list, from, to),
		});
	}

	listBox.addEventListener("change", (event) => {
		if (event.target.matches(".todo-check")) toggleItem(event.target);
	});

	listBox.addEventListener("click", (event) => {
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
	onSavedElsewhere("todos", [], showSavedElsewhere);
}
