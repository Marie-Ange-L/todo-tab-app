// Where the app keeps its data. Every module goes through load() and save(),
// so the backend (localStorage today, a synced database later) only changes here.

const PREFIX = "todo-tab-app:";

// Keys of the first version, moved once to the prefixed JSON format.
const LEGACY_KEYS = {
	name: "userName",
	todos: "todoItems",
	tracker: "dailyTrackerData",
	notes: "notesContent",
};
const LEGACY_JSON_KEYS = ["todos", "tracker"];
const LEGACY_NAME_PLACEHOLDER = "'click to add name'"; // was saved as a real name

function migrateLegacyData() {
	for (const [key, legacyKey] of Object.entries(LEGACY_KEYS)) {
		const legacyValue = localStorage.getItem(legacyKey);
		if (legacyValue === null) continue;

		if (localStorage.getItem(PREFIX + key) === null) {
			try {
				let value = LEGACY_JSON_KEYS.includes(key) ? JSON.parse(legacyValue) : legacyValue;
				if (key === "name" && value === LEGACY_NAME_PLACEHOLDER) value = "";
				localStorage.setItem(PREFIX + key, JSON.stringify(value));
			} catch (error) {
				console.error(`Could not migrate "${legacyKey}", kept as is`, error);
				continue;
			}
		}
		localStorage.removeItem(legacyKey);
	}
}

// Runs before any module can read data.
migrateLegacyData();

// Each key as this tab last read or wrote it, to tell the changes made in
// another tab.
const seen = new Map();

function parse(raw, fallback) {
	if (raw === null) return fallback;
	try {
		return JSON.parse(raw) ?? fallback;
	} catch {
		return fallback;
	}
}

export async function load(key, fallback) {
	const raw = localStorage.getItem(PREFIX + key);
	seen.set(key, raw);
	return parse(raw, fallback);
}

export async function save(key, value) {
	const raw = JSON.stringify(value);
	localStorage.setItem(PREFIX + key, raw);
	seen.set(key, raw);
}

// Calls callback(value) when another tab of the app saves key: right away, or
// when this page shows again if it was asleep in the meantime (a page kept in
// the back/forward cache misses the change). Call it after load(key).
export function onSavedElsewhere(key, fallback, callback) {
	const check = () => {
		const raw = localStorage.getItem(PREFIX + key);
		if (raw === seen.get(key)) return;
		seen.set(key, raw);
		callback(parse(raw, fallback));
	};
	window.addEventListener("storage", (event) => {
		if (event.storageArea === localStorage && event.key === PREFIX + key) check();
	});
	window.addEventListener("pageshow", check);
	document.addEventListener("visibilitychange", () => {
		if (!document.hidden) check();
	});
}
