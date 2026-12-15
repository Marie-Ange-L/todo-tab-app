// Random Unsplash image, with its description and author.

import { t, onLanguageChange } from "../i18n.js";

const API_URL = "https://api.unsplash.com/photos/random/";
const ACCESS_KEY = "7r9FtuBLZzMDqHTSzzqyf6daGqHGxXfMwbyupzu-Geo";
const KEYWORDS = ["art", "color", "graphic"];

const imageEl = document.getElementById("unsplashImage");
const titleEl = document.getElementById("imageTitle");
const authorEl = document.getElementById("imageAuthor");

let photo = null; // the image shown, kept to translate its credit

function capitalizeFirstLetter(string) {
	return string.charAt(0).toUpperCase() + string.slice(1);
}

// "By: <author> on Unsplash", built without innerHTML: the author's name
// comes from the API.
function renderCredit() {
	if (!photo) return;
	const link = document.createElement("a");
	link.href = photo.imageUrl;
	link.target = "_blank";
	link.textContent = "Unsplash";
	authorEl.replaceChildren(`${t("image.credit", { author: photo.author })} `, link);
}

async function loadImage() {
	try {
		const keyword = KEYWORDS[Math.floor(Math.random() * KEYWORDS.length)];
		const response = await fetch(
			`${API_URL}?client_id=${ACCESS_KEY}&license=free&query=${keyword}`
		);
		if (!response.ok) {
			throw new Error("Failed to fetch random image");
		}
		const data = await response.json();

		const title = capitalizeFirstLetter(data.alt_description);
		photo = { imageUrl: data.urls.regular, author: data.user.name };

		imageEl.src = photo.imageUrl;
		imageEl.alt = title;
		titleEl.textContent = title;
		renderCredit();
		imageEl.parentElement.href = data.links.html;
	} catch (error) {
		console.error("Error fetching random image:", error);
	}
}

export function initUnsplash() {
	imageEl.alt = t("image.alt");
	onLanguageChange(renderCredit);
	loadImage(); // not awaited: the page is shown without waiting for the network
}
