// Random quote picked from quotes.json.

import { t } from "../i18n.js";

const quoteTextEl = document.querySelector(".quote-text");
const quoteAuthorEl = document.querySelector(".quote-author");

export async function initQuote() {
	quoteTextEl.textContent = t("quote.loading");
	quoteAuthorEl.textContent = t("quote.author");

	try {
		const response = await fetch("quotes.json");
		if (!response.ok) {
			throw new Error(`HTTP error! Status: ${response.status}`);
		}
		const quotes = await response.json();
		const quote = quotes[Math.floor(Math.random() * quotes.length)];

		quoteTextEl.textContent = quote.content;
		quoteAuthorEl.textContent = quote.author;
	} catch (error) {
		console.error("Error fetching quotes", error);
	}
}
