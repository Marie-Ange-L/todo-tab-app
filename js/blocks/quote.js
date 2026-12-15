// Random quote picked from quotes.json.

const quoteTextEl = document.querySelector(".quote-text");
const quoteAuthorEl = document.querySelector(".quote-author");

export async function initQuote() {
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
