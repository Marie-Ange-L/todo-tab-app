// Daily tracker: habits to check (their emoji is the check box), a progress
// bar and a message. Everything is unchecked again at midnight.

import { load, save } from "../storage.js";
import { t, onLanguageChange } from "../i18n.js";
import { onDayChange } from "../clock.js";

const MAX_HABITS = 7; // as many as fit in the card on a 1280x720 screen

// Their names follow the language.
const DEFAULT_HABITS = [
	{ id: "water", nameKey: "tracker.habits.water", emoji: "💧" },
	{ id: "work", nameKey: "tracker.habits.work", emoji: "🎯" },
	{ id: "read", nameKey: "tracker.habits.read", emoji: "📖" },
	{ id: "yoga", nameKey: "tracker.habits.yoga", emoji: "🧘‍♀️" },
	{ id: "learn", nameKey: "tracker.habits.learn", emoji: "💡" },
	{ id: "walk", nameKey: "tracker.habits.walk", emoji: "🚶‍♀️" },
	{ id: "journal", nameKey: "tracker.habits.journal", emoji: "✍️" },
];

const listEl = document.getElementById("habit_list");
const progressEl = document.getElementById("progress_bar");
const messageEl = document.getElementById("progress_message");
const habitTemplate = document.getElementById("habit_template");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

// { day, habits: [{ id, emoji, name or nameKey, done }] }
let data;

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

function startNewDay() {
	data.day = today();
	data.habits.forEach((habit) => {
		habit.done = false;
	});
	save("tracker", data);
	renderView();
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

	onDayChange(startNewDay);
	onLanguageChange(renderView);
}
