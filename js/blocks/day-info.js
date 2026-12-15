// Date, time and day of the week in the header, plus the year in the footer.

import { t, getLocale, onLanguageChange } from "../i18n.js";
import { onMinuteChange } from "../clock.js";

// Indexed like Date.getDay(): Sunday first.
const DAY_SMILEYS = [
	"╰(*°▽°*)╯",
	"(┬┬﹏┬┬)",
	"(●'◡'●)",
	"(✿◡‿◡)",
	"（￣︶￣）↗",
	"(❁´◡`❁)",
	"☆*: .｡. o(≧▽≦)o .｡.:*☆",
];

const dayInfoEl = document.getElementById("day_info");
const yearEl = document.getElementById("year");

function render() {
	const now = new Date();
	const locale = getLocale();
	const date = new Intl.DateTimeFormat(locale, {
		day: "numeric",
		month: "long",
		year: "numeric",
	}).format(now);
	const weekday = new Intl.DateTimeFormat(locale, { weekday: "long" }).format(now);
	const time = `${now.getHours()}:${String(now.getMinutes()).padStart(2, "0")}`;

	const day = document.createElement("strong");
	day.textContent = weekday;

	const paragraph = document.createElement("p");
	paragraph.append(
		`${date} | ${time}`,
		document.createElement("br"),
		DAY_SMILEYS[now.getDay()],
		document.createElement("br"),
		`${t("day.itIs")} `,
		day
	);
	dayInfoEl.replaceChildren(paragraph);
	yearEl.textContent = now.getFullYear();
}

export function initDayInfo() {
	render();
	onMinuteChange(render);
	onLanguageChange(render);
}
