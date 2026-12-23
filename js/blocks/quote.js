// Quote of the day, drawn at random from quotes.json and kept until midnight
// (a button draws another one). The text is split into two balanced lines.

import { load, save, onSavedElsewhere } from "../storage.js";
import { t, onLanguageChange } from "../i18n.js";
import { onDayChange } from "../clock.js";

// Longer quotes need more than two lines on the narrowest desktop layout
// (1200px wide). 1741 of the 2127 quotes are kept.
const MAX_LENGTH = 120;

const container = document.querySelector(".quote-container");
const textEl = document.querySelector(".quote-text");
const authorEl = document.querySelector(".quote-author");
const nextButton = document.getElementById("quote_next");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

// { day, content, author }: the quote shown today, saved so that every new
// tab of the day shows it too. null while a message is shown instead.
let current = null;
let quotes = null; // quotes.json once loaded, without the long quotes

const today = () => new Date().toDateString();

async function loadQuotes() {
	if (quotes) return quotes;
	const response = await fetch("quotes.json");
	if (!response.ok) throw new Error(`HTTP ${response.status}`);
	quotes = (await response.json()).filter(
		(quote) => typeof quote.content === "string" && quote.content.length <= MAX_LENGTH,
	);
	return quotes;
}

// Splits the text into two lines: its width is set to half its length on a
// single line, a little more if a long word needs it, and the browser
// balances the two lines (text-wrap: balance). A text wider than the block
// takes the lines it needs.
function splitInTwoLines() {
	const { style } = textEl;
	style.maxWidth = "";
	if (!current) return; // a message, not a quote
	const available = textEl.getBoundingClientRect().width; // at most the block's width
	style.whiteSpace = "nowrap";
	style.width = "max-content";
	const { width: oneLine, height: lineHeight } = textEl.getBoundingClientRect();
	style.whiteSpace = "";
	style.width = "";
	if (!oneLine || oneLine / 2 > available) return; // hidden, or more than two lines anyway

	for (let width = oneLine / 2; width <= available; width *= 1.08) {
		style.maxWidth = `${Math.ceil(width)}px`;
		if (textEl.getBoundingClientRect().height < lineHeight * 2.5) return;
	}
	style.maxWidth = "";
}

function show(quote) {
	textEl.textContent = quote.content;
	authorEl.textContent = quote.author;
	splitInTwoLines();
}

function showMessage(key) {
	textEl.textContent = t(key);
	textEl.style.maxWidth = "";
	authorEl.textContent = "";
}

// Draws a quote other than the current one, shows it and keeps it for today.
async function drawQuote() {
	try {
		const all = await loadQuotes();
		const others = all.filter((quote) => quote.content !== current?.content);
		const list = others.length ? others : all;
		const { content, author } = list[Math.floor(Math.random() * list.length)];
		current = { day: today(), content, author };
		save("quote", current);
		show(current);
	} catch (error) {
		console.error("Error loading the quotes", error);
		current = null;
		showMessage("quote.unavailable");
	}
}

async function nextQuote() {
	const animate = !reducedMotion.matches;
	if (animate) {
		nextButton.firstElementChild.animate([{ rotate: "0turn" }, { rotate: "1turn" }], {
			duration: 500,
			easing: "ease-in-out",
		});
	}
	nextButton.disabled = true;
	await drawQuote();
	nextButton.disabled = false;
	if (animate) {
		for (const element of [textEl, authorEl]) {
			element.animate([{ opacity: 0, translate: "0 6px" }, { opacity: 1, translate: "0 0" }], {
				duration: 300,
				easing: "ease-out",
			});
		}
	}
}

// Today's quote, if a tab drew it already: every tab shows the same one.
async function showTodaysQuote() {
	const saved = await load("quote", null);
	if (saved?.day === today()) {
		current = saved;
		show(current);
	} else {
		if (!current) showMessage("quote.loading");
		drawQuote(); // not awaited: the page is shown without waiting for the network
	}
}

export async function initQuote() {
	await showTodaysQuote();

	nextButton.addEventListener("click", nextQuote);
	onDayChange(showTodaysQuote);
	onSavedElsewhere("quote", null, (saved) => {
		if (saved?.day !== today()) return;
		current = saved;
		show(current);
	});
	// The quotes stay in English; a message is tried again in the new language.
	onLanguageChange(() => {
		if (!current) drawQuote();
	});

	// The width of the two lines depends on the font (Pacifico may arrive after
	// the quote) and on the width of the block.
	document.fonts.addEventListener("loadingdone", splitInTwoLines);
	let lastWidth = 0;
	new ResizeObserver(([entry]) => {
		const width = Math.round(entry.contentRect.width);
		if (width !== lastWidth) {
			lastWidth = width;
			splitInTwoLines();
		}
	}).observe(container);
}
