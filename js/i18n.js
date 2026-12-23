// Translations (EN/FR): current language, t() for texts built in JS, and the
// static texts of index.html, marked with:
//   data-i18n="key"                        → text content
//   data-i18n-attr="title:key, alt:key2"   → attributes
//   data-lang="fr"                         → rich text shown only in that language
// Only static texts use these attributes: texts that JS replaces at runtime
// (quote, image description…) are set with t() by their module instead.
//
// The texts are in locales/<language>.json. {name} marks a value filled in by
// the code. A non-breaking space, written   so it stays visible, goes
// before "!", "?" and ":" in French, and before the emoji of the tracker
// labels so it never ends up alone on a line.

import { load, save, onSavedElsewhere } from "./storage.js";
import en from "../locales/en.json" with { type: "json" };
import fr from "../locales/fr.json" with { type: "json" };

const translations = { en, fr };
const LANGUAGES = Object.keys(translations);
const LOCALES = { en: "en-US", fr: "fr-FR" };

let language = "en";
const listeners = new Set();

function detectLanguage() {
	const preferred = navigator.languages?.[0] ?? navigator.language ?? "en";
	return preferred.toLowerCase().startsWith("fr") ? "fr" : "en";
}

function lookup(dictionary, key) {
	return key.split(".").reduce((node, part) => node?.[part], dictionary);
}

// t("notes.title"), or with values: t("image.credit", { author: "Jane" }).
// A list (like the tracker messages) is returned as is.
export function t(key, values = {}) {
	const text = lookup(translations[language], key) ?? lookup(translations.en, key) ?? key;
	if (typeof text !== "string") return text;
	return text.replace(/\{(\w+)\}/g, (match, name) => values[name] ?? match);
}

export function getLanguage() {
	return language;
}

// For Intl date formatting.
export function getLocale() {
	return LOCALES[language];
}

export function onLanguageChange(listener) {
	listeners.add(listener);
}

// Translates the marked elements inside root (and root itself). Modules call
// it for elements they create from a <template>.
export function translate(root) {
	const marked = (selector) => [
		...(root.matches?.(selector) ? [root] : []),
		...root.querySelectorAll(selector),
	];

	marked("[data-i18n]").forEach((element) => {
		element.textContent = t(element.dataset.i18n);
	});

	marked("[data-i18n-attr]").forEach((element) => {
		for (const pair of element.dataset.i18nAttr.split(",")) {
			const [attribute, key] = pair.split(":").map((part) => part.trim());
			element.setAttribute(attribute, t(key));
		}
	});

	marked("[data-lang]").forEach((element) => {
		element.hidden = element.dataset.lang !== language;
	});
}

function translatePage() {
	document.documentElement.lang = language;
	translate(document);
}

export async function initI18n() {
	const saved = await load("language", null);
	language = LANGUAGES.includes(saved) ? saved : detectLanguage();
	translatePage();
	// The language chosen in another tab.
	onSavedElsewhere("language", null, showLanguage);
}

function showLanguage(newLanguage) {
	if (!LANGUAGES.includes(newLanguage) || newLanguage === language) return;
	language = newLanguage;
	translatePage();
	listeners.forEach((listener) => listener(language));
}

export async function setLanguage(newLanguage) {
	if (!LANGUAGES.includes(newLanguage) || newLanguage === language) return;
	await save("language", newLanguage);
	showLanguage(newLanguage);
}
