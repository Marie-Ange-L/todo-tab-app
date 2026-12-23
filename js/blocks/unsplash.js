// Image of the day from Unsplash, the same in every tab, with arrows to go
// back and forth. Photos come 30 at a time, so a new day or a click rarely
// costs a request for a batch: the requests an hour of the API key (50 in
// demo mode, 1000 in production) are shared by every visitor of the site.
// If no photo can be shown (no network, no request left), the card shows an
// illustration; once a photo has been shown, the last one stays.
// The photos follow the themes chosen with the pencil (Unsplash topics).
// The requests go through the site's function, which holds the access key.

import { load, save, onSavedElsewhere } from "../storage.js";
import { t, onLanguageChange } from "../i18n.js";
import { onDayChange } from "../clock.js";

const API_URL = "/api/unsplash"; // netlify/functions/unsplash.mjs
const REQUEST_INTERVAL = 60_000; // at most one request a minute, however often → is clicked
const UNSPLASH_URL = "https://unsplash.com/";
const APP_NAME = "todo_tab_app"; // in the links to Unsplash, as its guidelines ask

const card = document.getElementById("image_card");
const linkEl = document.getElementById("image_link");
let imageEl = document.getElementById("unsplashImage"); // replaced by each new photo
const infoEl = document.getElementById("image_info");
const titleEl = document.getElementById("imageTitle");
const creditEl = document.getElementById("imageAuthor");
const previousButton = document.getElementById("image_previous");
const nextButton = document.getElementById("image_next");
const editButton = document.getElementById("image_edit");
const themesForm = document.getElementById("image_themes");
const themeList = themesForm.querySelector(".theme-list");
const themeInputs = [...themeList.querySelectorAll('input[name="theme"]')];
const themesHint = document.getElementById("themes_hint");
const themesError = document.getElementById("themes_error");
const cancelThemesButton = document.getElementById("themes_cancel");
const saveThemesButton = document.getElementById("themes_save");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

const THEMES = themeInputs.map((input) => input.value); // in their order on the card
const DEFAULT_THEMES = ["3d-renders", "experimental", "textures-patterns"]; // also in the function

// { day, photos: [{ url, description, author, authorUrl, pageUrl, downloadUrl }], index, seen, fetchedAt }:
// the last batch, the photo of the day in it, and the furthest photo of the
// batch shown so far (the batch can start over, and ← goes back).
// Saved so that every tab shows the same photo.
let state = null;
let shown = null; // the photo on screen
let changing = false; // while the photo an arrow asked for loads
let requestedAt = 0; // the last request of this tab, even one that failed
let themes = DEFAULT_THEMES; // saved apart from the photos, in the order of THEMES
let savingThemes = false; // while the photos on new themes load

const today = () => new Date().toDateString();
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
		downloadUrl: isWebUrl(links.download_location) ? links.download_location : null,
	};
}

const themesFrom = (saved) => {
	const chosen = THEMES.filter((theme) => Array.isArray(saved) && saved.includes(theme));
	return chosen.length ? chosen : DEFAULT_THEMES;
};

function fromSaved(saved) {
	const photos = (Array.isArray(saved?.photos) ? saved.photos : [])
		.filter((photo) => [photo?.url, photo?.authorUrl, photo?.pageUrl].every(isWebUrl) && isText(photo.author))
		.map((photo) => ({
			...photo,
			description: isText(photo.description) ? photo.description : null,
			downloadUrl: isWebUrl(photo.downloadUrl) ? photo.downloadUrl : null,
		}));
	if (!photos.length) return null;
	const isIndex = (value) => Number.isInteger(value) && value >= 0 && value < photos.length;
	const index = isIndex(saved.index) ? saved.index : 0;
	return {
		day: saved.day,
		photos,
		index,
		// Saved without seen, by an older version: the photos up to the photo of the day were shown.
		seen: isIndex(saved.seen) && saved.seen >= index ? saved.seen : index,
		fetchedAt: Number(saved.fetchedAt) || 0,
	};
}

// 30 photos on these themes.
async function fetchPhotos(topics) {
	const params = new URLSearchParams({ topics: topics.join(",") });
	const response = await fetch(`${API_URL}/photos/random?${params}`);
	if (!response.ok) throw new Error(`Unsplash answered ${response.status}`);
	const photos = (await response.json()).map(fromApi).filter(Boolean);
	if (!photos.length) throw new Error("Unsplash sent no usable photo");
	return photos;
}

// Tells Unsplash that the photo is used, as its guidelines ask of apps that
// set a photo as a background: its photographer sees it in their downloads.
function trackDownload(photo) {
	if (!photo.downloadUrl) return;
	const { pathname, search } = new URL(photo.downloadUrl); // /photos/<id>/download?ixid=…
	fetch(`${API_URL}${pathname}${search}`).catch((error) => console.warn("Could not tell Unsplash about the photo", error));
}

/* Card
   ========================================================================== */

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

// The photo's image once it has loaded, or null if it cannot load.
async function loadImage(photo) {
	const image = new Image();
	image.src = photo.url;
	try {
		await image.decode();
		return image;
	} catch {
		console.warn("Could not load the photo", photo.url);
		return null;
	}
}

// The photo of the day, once it has loaded: until then the card keeps what
// it shows, and it keeps it if the photo cannot load. The new photo fades in
// over the last one, which stays below until then.
async function showPhoto() {
	const photo = state?.photos[state.index];
	if (!photo || photo.url === shown?.url) return;
	const image = await loadImage(photo);
	if (!image || photo !== state?.photos[state.index]) return; // or another photo was asked for meanwhile

	const previous = imageEl;
	previous.removeAttribute("id");
	image.id = "unsplashImage";
	previous.after(image);
	imageEl = image;
	shown = photo;
	linkEl.href = photo.pageUrl;
	renderTexts();
	infoEl.hidden = false;
	card.classList.add("has-photo");
	card.classList.remove("is-empty");
	if (!reducedMotion.matches) {
		await image.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: "ease-out" }).finished;
	}
	previous.remove();
}

// Once the card has tried, the illustration if it has no photo to show.
function showIllustrationIfEmpty() {
	card.classList.toggle("is-empty", !shown);
}

/* Choosing the photo
   ========================================================================== */

// ← only goes back within the batch: there is nothing before its first photo.
function updateArrows() {
	previousButton.setAttribute("aria-disabled", !(state?.index > 0));
}

// Saves the photo of the day, for every tab. The first time a photo of the
// batch shows, the tab that chose it tells Unsplash.
function choose(next) {
	state = { ...next, day: today(), seen: Math.max(next.seen, next.index) };
	save("image", state);
	if (state.index > next.seen) trackDownload(state.photos[state.index]);
	updateArrows();
}

// A new batch, none of it shown yet.
const newBatch = (photos, fetchedAt) => ({ photos, index: 0, seen: -1, fetchedAt });

// Moves to the next photo of the batch. Past the end of the batch comes a new
// one, unless a request was made less than a minute ago or fails: then the
// batch starts over.
async function nextPhoto() {
	const next = (state?.index ?? -1) + 1;
	const lastRequest = Math.max(state?.fetchedAt ?? 0, requestedAt);
	if (state && next < state.photos.length) {
		choose({ ...state, index: next });
	} else if (Date.now() - lastRequest < REQUEST_INTERVAL) {
		if (state) choose({ ...state, index: 0 }); // else nothing to show
	} else {
		requestedAt = Date.now();
		try {
			choose(newBatch(await fetchPhotos(themes), requestedAt));
		} catch (error) {
			console.warn("Could not load photos from Unsplash", error);
			// The other tabs wait a minute too before they try again.
			if (state) choose({ ...state, index: 0, fetchedAt: requestedAt });
		}
	}
}

// Back to the photo before in the batch: no request.
function previousPhoto() {
	if (state?.index > 0) choose({ ...state, index: state.index - 1 });
}

// The saved photo, if it is today's (another tab may have chosen it already),
// or else the next one.
async function showTodaysPhoto(saved) {
	state = fromSaved(saved);
	updateArrows();
	if (state?.day !== today()) {
		showPhoto(); // the last one, until today's is chosen
		await nextPhoto();
	}
	await showPhoto();
	showIllustrationIfEmpty();
}

// A click on an arrow: the arrow nudges that way, and the photo fades in once
// loaded. Clicks meanwhile are ignored; the buttons stay enabled, so that the
// focus stays on them.
async function changePhoto(button, choosePhoto, shift) {
	if (changing || button.getAttribute("aria-disabled") === "true") return;
	changing = true;
	card.setAttribute("aria-busy", "true");
	if (!reducedMotion.matches) {
		button.firstElementChild.animate([{ translate: "0" }, { translate: `${shift}px` }, { translate: "0" }], {
			duration: 300,
			easing: "ease-in-out",
		});
	}
	await choosePhoto();
	await showPhoto();
	showIllustrationIfEmpty();
	card.setAttribute("aria-busy", "false");
	changing = false;
}

/* Themes
   ========================================================================== */

function setEditing(editing) {
	themesForm.hidden = !editing;
	// What the panel covers can't be reached meanwhile.
	for (const element of [linkEl, infoEl, editButton, previousButton, nextButton]) element.inert = editing;
}

// A change also hides the message of a failed save.
function updateThemesHint() {
	const none = !themeInputs.some((input) => input.checked);
	themesHint.hidden = !none;
	themesError.hidden = true;
	saveThemesButton.disabled = none;
}

// While the photos on the new themes load, the panel can't change.
function setSavingThemes(saving) {
	savingThemes = saving;
	themesForm.setAttribute("aria-busy", saving);
	themeList.disabled = saving;
	cancelThemesButton.disabled = saving;
	saveThemesButton.disabled = saving;
	saveThemesButton.dataset.i18n = saving ? "image.loading" : "image.save";
	saveThemesButton.textContent = t(saveThemesButton.dataset.i18n);
}

function openThemes() {
	for (const input of themeInputs) input.checked = themes.includes(input.value);
	updateThemesHint();
	setEditing(true);
	themeInputs[0].focus();
}

function closeThemes() {
	setEditing(false);
	editButton.focus();
}

// New themes: a new batch on them at once, whose first photo becomes the
// photo of the day. The panel stays open until that photo has loaded. If no
// batch comes, the panel says so and the themes stay as they were.
async function saveThemes() {
	const chosen = themeInputs.filter((input) => input.checked).map((input) => input.value);
	if (!chosen.length || chosen.join() === themes.join()) {
		closeThemes();
		return;
	}
	setSavingThemes(true);
	requestedAt = Date.now();
	let photos;
	try {
		photos = await fetchPhotos(chosen);
	} catch (error) {
		console.warn("Could not load photos from Unsplash", error);
		setSavingThemes(false);
		themesError.hidden = false;
		saveThemesButton.focus();
		return;
	}
	themes = chosen;
	save("image-themes", themes);
	choose(newBatch(photos, requestedAt));
	await loadImage(photos[0]);
	setSavingThemes(false);
	closeThemes();
	await showPhoto();
	showIllustrationIfEmpty();
}

export async function initUnsplash() {
	themes = themesFrom(await load("image-themes", null));
	// Not awaited: the page is shown without waiting for the network.
	showTodaysPhoto(await load("image", null));

	previousButton.addEventListener("click", () => changePhoto(previousButton, previousPhoto, -3));
	nextButton.addEventListener("click", () => changePhoto(nextButton, nextPhoto, 3));
	editButton.addEventListener("click", openThemes);
	cancelThemesButton.addEventListener("click", closeThemes);
	themesForm.addEventListener("change", updateThemesHint);
	themesForm.addEventListener("submit", (event) => {
		event.preventDefault();
		saveThemes();
	});
	themesForm.addEventListener("keydown", (event) => {
		if (event.key !== "Escape" || savingThemes) return;
		event.preventDefault();
		closeThemes();
	});
	onDayChange(async () => showTodaysPhoto(await load("image", null)));
	// The photo chosen in another tab, never saved back.
	onSavedElsewhere("image", null, (saved) => {
		const other = fromSaved(saved);
		if (other?.day !== today()) return;
		state = other;
		updateArrows();
		showPhoto().then(showIllustrationIfEmpty);
	});
	// The themes chosen in another tab, never saved back; an open panel keeps
	// its draft. That tab also chose the new photo, which shows here as well.
	onSavedElsewhere("image-themes", null, (saved) => {
		themes = themesFrom(saved);
	});
	onLanguageChange(() => {
		if (shown) renderTexts();
	});
}
