// "About this app" modal, opened from the footer.

const aboutLink = document.getElementById("aboutLink");
const modalEl = document.getElementById("aboutModal");
const closeButtons = [
	document.getElementById("closeModal"),
	document.getElementById("modalOkButton"),
];

export function initAboutModal() {
	aboutLink.addEventListener("click", (event) => {
		event.preventDefault();
		modalEl.style.display = "block";
	});
	closeButtons.forEach((button) =>
		button.addEventListener("click", () => {
			modalEl.style.display = "none";
		})
	);
}
