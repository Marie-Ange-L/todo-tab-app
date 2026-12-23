// Calls the Unsplash API for the image card with the site's access key, read
// from the UNSPLASH_ACCESS_KEY environment variable (set in Netlify's site
// settings). Unsplash asks to keep the key confidential: it never reaches the
// browser. Only what the card needs goes through, with fixed parameters: a
// batch of photos on the themes the card offers, and the download event of a
// photo.

const API_URL = "https://api.unsplash.com";
const BATCH_SIZE = 30; // the most the API sends at once
const PHOTO_ID = /^[\w-]+$/;

// The Unsplash topics the card offers (index.html lists them by slug), by id.
const TOPICS = {
	wallpapers: "bo8jQKTaE0Y",
	nature: "6sMVjTLSkeQ",
	"3d-renders": "CDwuwXJAbEw",
	experimental: "qPYsDzvJOYc",
	film: "hmenvQhUmxM",
	"street-photography": "xHxYTMHLgOc",
	"architecture-interior": "M8jVbLbTRws",
	"textures-patterns": "iUIsnVtjB0Y",
	travel: "Fzo3zuOHN6w",
	people: "towJZFskpGg",
};
const DEFAULT_TOPICS = ["3d-renders", "experimental", "textures-patterns"];

// The topics asked for ("?topics=nature,travel"), in the order of TOPICS, or
// null if one is unknown. Without any, the card's default ones.
function topicsOf(request) {
	const asked = new URL(request.url).searchParams.get("topics");
	const slugs = asked ? asked.split(",") : DEFAULT_TOPICS;
	if (!slugs.every((slug) => Object.hasOwn(TOPICS, slug))) return null;
	return Object.keys(TOPICS).filter((slug) => slugs.includes(slug));
}

function batchUrl(topics) {
	const url = new URL("/photos/random", API_URL);
	url.searchParams.set("count", BATCH_SIZE);
	url.searchParams.set("topics", topics.map((slug) => TOPICS[slug]).join(","));
	url.searchParams.set("content_filter", "high");
	return url;
}

function downloadUrl(id, request) {
	const url = new URL(`/photos/${id}/download`, API_URL);
	const ixid = new URL(request.url).searchParams.get("ixid");
	if (ixid) url.searchParams.set("ixid", ixid); // Unsplash asks to keep it
	return url;
}

const fail = (status, message) => Response.json({ errors: [message] }, { status, headers: { "Cache-Control": "no-store" } });

export default async (request, context) => {
	const key = process.env.UNSPLASH_ACCESS_KEY;
	if (!key) {
		console.error("UNSPLASH_ACCESS_KEY is not set");
		return fail(500, "Not configured");
	}
	const { id } = context.params;
	if (id !== undefined && !PHOTO_ID.test(id)) return fail(400, "Unknown photo");
	const topics = id === undefined ? topicsOf(request) : null;
	if (id === undefined && !topics) return fail(400, "Unknown topic");

	let response;
	try {
		response = await fetch(id === undefined ? batchUrl(topics) : downloadUrl(id, request), {
			headers: { Authorization: `Client-ID ${key}`, "Accept-Version": "v1" },
		});
	} catch (error) {
		console.error("Could not reach Unsplash", error);
		return fail(502, "Unsplash could not be reached");
	}

	const headers = { "Content-Type": "application/json", "Cache-Control": "no-store" };
	for (const name of ["X-Ratelimit-Limit", "X-Ratelimit-Remaining"]) {
		if (response.headers.has(name)) headers[name] = response.headers.get(name);
	}
	// A batch is shared by every visitor who asks for the same themes in the
	// same minute: however often this is called, Unsplash gets at most one
	// request a minute for them. A download event is never cached, so that
	// each one counts.
	if (id === undefined && response.ok) headers["Netlify-CDN-Cache-Control"] = "public, durable, max-age=60";
	return new Response(response.body, { status: response.status, headers });
};

export const config = {
	path: ["/api/unsplash/photos/random", "/api/unsplash/photos/:id/download"],
	method: "GET",
};
