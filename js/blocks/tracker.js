// Daily tracker: habits to check, a progress bar and a message.
// Everything is unchecked again on the first visit of a new day.

import { load, save } from "../storage.js";
import { t, onLanguageChange } from "../i18n.js";

const progressEl = document.querySelector("#progress_bar .progress");
const messageEl = document.getElementById("progress_message");
const checkboxes = document.querySelectorAll(".daily-list input[type='checkbox']");

let data;

function today() {
	return new Date().toLocaleDateString();
}

function updateProgress() {
	progressEl.style.width = (data.progressCounter / checkboxes.length) * 100 + "%";
	const messages = t("tracker.progress"); // one per number of checked habits, from 0 up
	messageEl.textContent = messages[Math.min(data.progressCounter, messages.length - 1)];
}

function resetDailyTracker() {
	data.progressCounter = 0;
	data.checkboxStates = {};
	data.resetDay = today();

	checkboxes.forEach((checkbox) => {
		checkbox.checked = false;
	});

	updateProgress();
	save("tracker", data);
}

export async function initTracker() {
	data = await load("tracker", {
		progressCounter: 0,
		checkboxStates: {},
		resetDay: today(),
	});

	checkboxes.forEach((checkbox) => {
		checkbox.checked = data.checkboxStates[checkbox.id] || false;
		checkbox.addEventListener("change", () => {
			data.progressCounter += checkbox.checked ? 1 : -1;
			data.progressCounter = Math.max(0, Math.min(data.progressCounter, checkboxes.length));
			data.checkboxStates[checkbox.id] = checkbox.checked;

			updateProgress();
			save("tracker", data);
		});
	});

	updateProgress();
	if (data.resetDay !== today()) {
		resetDailyTracker();
	}
	onLanguageChange(updateProgress);
}
