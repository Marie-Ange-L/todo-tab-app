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

export async function load(key, fallback) {
	const raw = localStorage.getItem(PREFIX + key);
	if (raw === null) return fallback;
	try {
		return JSON.parse(raw) ?? fallback;
	} catch {
		return fallback;
	}
}

export async function save(key, value) {
	localStorage.setItem(PREFIX + key, JSON.stringify(value));
}
