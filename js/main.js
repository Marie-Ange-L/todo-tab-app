// Entry point: translates the page, then starts each block.

import { initI18n } from "./i18n.js";
import { initName } from "./blocks/name.js";
import { initDayInfo } from "./blocks/day-info.js";
import { initTodo } from "./blocks/todo.js";
import { initQuote } from "./blocks/quote.js";
import { initTracker } from "./blocks/tracker.js";
import { initNotes } from "./blocks/notes.js";
import { initUnsplash } from "./blocks/unsplash.js";
import { initAboutModal } from "./blocks/about-modal.js";
import { initLanguageSwitch } from "./blocks/language-switch.js";

const blocks = [
	initName,
	initDayInfo,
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
