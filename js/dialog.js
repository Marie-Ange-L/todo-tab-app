// What the app's dialogs (native <dialog>) share.

// A click on the backdrop closes the dialog. It must start there too, so that
// selecting text and releasing the mouse outside doesn't close it.
export function closeOnClickOutside(dialog) {
	const isOutside = (event) => {
		const box = dialog.getBoundingClientRect();
		return (
			event.target === dialog &&
			(event.clientX < box.left ||
				event.clientX > box.right ||
				event.clientY < box.top ||
				event.clientY > box.bottom)
		);
	};
	let pressedOutside = false;
	dialog.addEventListener("pointerdown", (event) => {
		pressedOutside = isOutside(event);
	});
	dialog.addEventListener("click", (event) => {
		if (pressedOutside && isOutside(event)) dialog.close();
		pressedOutside = false;
	});
}
