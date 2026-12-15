// EN | FR buttons in the footer.

import { getLanguage, setLanguage, onLanguageChange } from "../i18n.js";

const buttons = document.querySelectorAll(".language-switch button");

function updateButtons() {
	buttons.forEach((button) => {
		button.setAttribute("aria-pressed", button.dataset.language === getLanguage());
	});
}

export function initLanguageSwitch() {
	updateButtons();
	buttons.forEach((button) => {
		button.addEventListener("click", () => setLanguage(button.dataset.language));
	});
	onLanguageChange(updateButtons);
}
