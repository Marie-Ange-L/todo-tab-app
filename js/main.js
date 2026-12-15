// Entry point: translates the page, starts each block, then shows the page.

import { initI18n } from "./i18n.js";
import { initName } from "./blocks/name.js";
import { initDayInfo } from "./blocks/day-info.js";
import { initShortcuts } from "./blocks/shortcuts.js";
import { initTodo } from "./blocks/todo.js";
import { initQuote } from "./blocks/quote.js";
import { initTracker } from "./blocks/tracker.js";
import { initNotes } from "./blocks/notes.js";
import { initUnsplash } from "./blocks/unsplash.js";
import { initAboutModal } from "./blocks/about-modal.js";
import { initLanguageSwitch } from "./blocks/language-switch.js";

// Each init resolves once its block shows the saved data. Network content
// (quote, image) arrives later.
const blocks = [
	initName,
	initDayInfo,
	initShortcuts,
	initTodo,
	initQuote,
	initTracker,
	initNotes,
	initUnsplash,
	initAboutModal,
	initLanguageSwitch,
];

try {
	await initI18n();
} catch (error) {
	console.error("Could not translate the page", error);
}

// A block that fails doesn't stop the others.
const results = await Promise.allSettled(blocks.map(async (init) => init()));
results.forEach((result, i) => {
	if (result.status === "rejected") {
		console.error(`Could not start ${blocks[i].name}`, result.reason);
	}
});

// The page is ready: show it (it was hidden by the script in index.html).
document.documentElement.classList.remove("loading");
