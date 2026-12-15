// Random Unsplash image, with its description and author.

const API_URL = "https://api.unsplash.com/photos/random/";
const ACCESS_KEY = "7r9FtuBLZzMDqHTSzzqyf6daGqHGxXfMwbyupzu-Geo";
const KEYWORDS = ["art", "color", "graphic"];

const imageEl = document.getElementById("unsplashImage");
const titleEl = document.getElementById("imageTitle");
const authorEl = document.getElementById("imageAuthor");

function capitalizeFirstLetter(string) {
	return string.charAt(0).toUpperCase() + string.slice(1);
}

// "By: <author> on Unsplash", built without innerHTML: the author's name
// comes from the API.
function renderCredit(author, imageUrl) {
	const link = document.createElement("a");
	link.href = imageUrl;
	link.target = "_blank";
	link.textContent = "Unsplash";
	authorEl.replaceChildren(`By: ${author} on `, link);
}

export async function initUnsplash() {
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
		const imageUrl = data.urls.regular;

		imageEl.src = imageUrl;
		imageEl.alt = title;
		titleEl.textContent = title;
		renderCredit(data.user.name, imageUrl);
		imageEl.parentElement.href = data.links.html;
	} catch (error) {
		console.error("Error fetching random image:", error);
	}
}
