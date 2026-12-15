// Todo list: click toggles done, right click deletes.

import { load, save } from "../storage.js";
import { t } from "../i18n.js";

const listEl = document.querySelector("#todo ul");
const inputEl = document.getElementById("todo_text");
const addButton = document.getElementById("todo_btn");

let todos = [];

function saveTodos() {
	save("todos", todos);
}

function toggleTodoDone(listItem) {
	listItem.classList.toggle("done");

	const itemText = listItem.textContent;
	const storedItem = todos.find((item) => item.text === itemText);
	if (storedItem) {
		storedItem.done = !storedItem.done;
		saveTodos();
	}
}

function confirmTodoDelete(listItem) {
	if (confirm(t("todo.confirmDelete"))) {
		listItem.remove();

		const index = todos.findIndex((item) => item.id === listItem.dataset.id);
		if (index !== -1) {
			todos.splice(index, 1);
		}

		saveTodos();
	}
}

function renderTodo(item) {
	const listItem = document.createElement("li");
	listItem.classList.add("list-item");
	listItem.textContent = item.text;
	listItem.dataset.id = item.id;

	if (item.done) {
		listItem.classList.add("done");
	}

	listItem.addEventListener("click", () => toggleTodoDone(listItem));
	listItem.addEventListener("contextmenu", (e) => {
		e.preventDefault();
		confirmTodoDelete(listItem);
	});

	listEl.appendChild(listItem);
}

function addTodo() {
	const text = inputEl.value.trim();
	if (!text) return;

	const item = { id: Date.now().toString(), text, done: false };
	todos.push(item);
	renderTodo(item);
	inputEl.value = "";
	saveTodos();
}

export async function initTodo() {
	todos = await load("todos", []);
	todos.forEach(renderTodo);

	addButton.addEventListener("click", addTodo);
	inputEl.addEventListener("keydown", (e) => {
		if (e.key === "Enter") {
			addTodo();
		}
	});
}
