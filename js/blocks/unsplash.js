// Random Unsplash image, with its description and its credits.

import { t, onLanguageChange } from "../i18n.js";

const API_URL = "https://api.unsplash.com/photos/random";
const ACCESS_KEY = "7r9FtuBLZzMDqHTSzzqyf6daGqHGxXfMwbyupzu-Geo";
const KEYWORDS = ["art", "color", "graphic"];
const UNSPLASH_URL = "https://unsplash.com/";
const APP_NAME = "todo_tab_app"; // in the links to Unsplash, as its guidelines ask

const linkEl = document.getElementById("image_link");
const imageEl = document.getElementById("unsplashImage");
const infoEl = document.getElementById("image_info");
const titleEl = document.getElementById("imageTitle");
const creditEl = document.getElementById("imageAuthor");

let shown = null; // the photo on screen

const isWebUrl = (value) => typeof value === "string" && value.startsWith("https://");
const isText = (value) => typeof value === "string" && value.trim() !== "";

function withReferral(url) {
	const link = new URL(url);
	link.searchParams.set("utm_source", APP_NAME);
	link.searchParams.set("utm_medium", "referral");
	return link.href;
}

// What the card needs from a photo of the API, or null if something is missing.
function fromApi(photo) {
	const { urls, links, user } = photo ?? {};
	if (![urls?.regular, links?.html, user?.links?.html].every(isWebUrl)) return null;
	if (!isText(user.name)) return null;
	// Many photos have no description.
	const description = [photo.alt_description, photo.description].find(isText)?.trim();
	return {
		url: urls.regular,
		description: description ? description.charAt(0).toUpperCase() + description.slice(1) : null,
		author: user.name.trim(),
		authorUrl: withReferral(user.links.html),
		pageUrl: withReferral(links.html),
	};
}

async function fetchPhoto() {
	const params = new URLSearchParams({
		client_id: ACCESS_KEY,
		query: KEYWORDS[Math.floor(Math.random() * KEYWORDS.length)],
		content_filter: "high",
	});
	const response = await fetch(`${API_URL}?${params}`);
	if (!response.ok) throw new Error(`Unsplash answered ${response.status}`);
	const photo = fromApi(await response.json());
	if (!photo) throw new Error("Unsplash sent no usable photo");
	return photo;
}

function createLink(text, href) {
	const link = document.createElement("a");
	link.href = href;
	link.target = "_blank";
	link.textContent = text;
	return link;
}

// "Photo by <author> on <Unsplash>", both linked, as Unsplash asks.
function renderCredit() {
	const links = {
		author: [shown.author, shown.authorUrl],
		unsplash: ["Unsplash", withReferral(UNSPLASH_URL)],
	};
	const parts = t("image.credit").split(/\{(\w+)\}/);
	creditEl.replaceChildren(...parts.map((part, i) => (i % 2 ? createLink(...links[part]) : part)));
}

function renderTexts() {
	imageEl.alt = shown.description ?? t("image.alt");
	titleEl.textContent = shown.description ?? "";
	titleEl.hidden = !shown.description;
	renderCredit();
}

async function showRandomPhoto() {
	try {
		shown = await fetchPhoto();
	} catch (error) {
		console.warn("Could not load a photo from Unsplash", error);
		return;
	}
	imageEl.src = shown.url;
	linkEl.href = shown.pageUrl;
	renderTexts();
	infoEl.hidden = false;
}

export function initUnsplash() {
	onLanguageChange(() => {
		if (shown) renderTexts();
	});
	showRandomPhoto(); // not awaited: the page is shown without waiting for the network
}
