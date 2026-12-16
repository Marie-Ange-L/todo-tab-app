// Reorders the items of a list by dragging a handle inside them, with a
// mouse, a finger or a pen (Pointer Events). The up and down arrow keys on a
// focused handle move its item by one place.
//
// While dragging, the list only moves its items on screen. On drop it calls
// onMove(from, to) with the old and new indexes: the caller reorders its data
// and renders the list again.

const DRAG_THRESHOLD = 4; // px the pointer moves before a press becomes a drag
const SCROLL_EDGE = 40; // px from the edge of the visible area where dragging scrolls
const MAX_SCROLL_STEP = 12; // px per frame, right at the edge
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

export function makeSortable(list, { handle, onMove }) {
	const itemWith = (element) => [...list.children].find((child) => child.contains(element));

	list.addEventListener("pointerdown", (event) => {
		const grip = event.target.closest(handle);
		if (!grip || event.button !== 0 || list.children.length < 2) return;
		followPointer(list, itemWith(grip), grip, event, onMove);
	});

	list.addEventListener("keydown", (event) => {
		const grip = event.target.closest(handle);
		const step = { ArrowUp: -1, ArrowDown: 1 }[event.key];
		if (!grip || !step) return;
		event.preventDefault();
		const from = [...list.children].indexOf(itemWith(grip));
		const to = from + step;
		if (to >= 0 && to < list.children.length) onMove(from, to);
	});
}

// Starts dragging once the pointer has moved a little, so that a simple click
// on the handle does nothing.
function followPointer(list, item, grip, down, onMove) {
	let drag = null;
	grip.setPointerCapture(down.pointerId);

	const move = (event) => {
		if (!drag) {
			if (Math.abs(event.clientY - down.clientY) < DRAG_THRESHOLD) return;
			drag = startDrag(list, item, down.clientY, stop);
		}
		drag.follow(event.clientY);
	};

	function stop(event) {
		grip.removeEventListener("pointermove", move);
		grip.removeEventListener("pointerup", stop);
		grip.removeEventListener("pointercancel", stop);
		if (grip.hasPointerCapture(down.pointerId)) grip.releasePointerCapture(down.pointerId);
		drag?.end(event?.type === "pointerup" ? onMove : null);
	}

	grip.addEventListener("pointermove", move);
	grip.addEventListener("pointerup", stop);
	grip.addEventListener("pointercancel", stop);
}

function startDrag(list, item, startY, stop) {
	const items = [...list.children];
	const from = items.indexOf(item);
	const listTop = () => list.getBoundingClientRect().top;

	// Positions inside the list, which stay true when the page or the list
	// scrolls (the pointer is converted the same way).
	const origin = listTop();
	const boxes = items.map((element) => {
		const box = element.getBoundingClientRect();
		return { top: box.top - origin, height: box.height };
	});
	const own = boxes[from];
	const listHeight = list.getBoundingClientRect().height;
	const grabOffset = startY - origin - own.top;
	const scroller = scrollParent(list);

	let pointerY = startY;
	let to = from;
	let frame = 0;

	function layout() {
		// The item follows the pointer, without leaving its list.
		const top = clamp(pointerY - listTop() - grabOffset, 0, listHeight - own.height);
		item.style.translate = `0 ${top - own.top}px`;

		// Its new index: it passes an item below once its bottom edge crosses
		// that item's middle, and an item above once its top edge does. Held
		// at either end of the list, it so passes the last or the first item.
		const bottom = top + own.height;
		to = from;
		boxes.forEach((box, i) => {
			const middle = box.top + box.height / 2;
			if (i > from && bottom > middle) to++;
			if (i < from && top < middle) to--;
		});

		// The items between its old and new place slide to make room.
		items.forEach((element, i) => {
			if (i === from) return;
			const shift = from < i && i <= to ? -own.height : to <= i && i < from ? own.height : 0;
			element.style.translate = shift ? `0 ${shift}px` : "";
		});
	}

	// Near the top or bottom of the visible area, scrolls faster the closer
	// the pointer gets to the edge.
	function autoScroll() {
		if (!item.isConnected) return stop(); // the list was rendered again
		const { top, bottom } = visibleBounds(scroller);
		const speed = (depth) => Math.ceil((Math.min(depth, SCROLL_EDGE) / SCROLL_EDGE) * MAX_SCROLL_STEP);
		const above = top + SCROLL_EDGE - pointerY;
		const below = pointerY - (bottom - SCROLL_EDGE);
		const step = above > 0 ? -speed(above) : below > 0 ? speed(below) : 0;
		if (step) {
			scroller.scrollTop += step;
			layout();
		}
		frame = requestAnimationFrame(autoScroll);
	}

	const cancelOnEscape = (event) => {
		if (event.key !== "Escape") return;
		event.preventDefault();
		stop();
	};

	list.classList.add("is-sorting");
	item.classList.add("is-dragged");
	document.addEventListener("keydown", cancelOnEscape);
	frame = requestAnimationFrame(autoScroll);

	return {
		follow(y) {
			pointerY = y;
			layout();
		},
		// Without onMove (cancelled), or dropped where it was, the items slide
		// back to their place. Once moved, the caller has rendered new items.
		end(onMove) {
			cancelAnimationFrame(frame);
			document.removeEventListener("keydown", cancelOnEscape);
			list.classList.remove("is-sorting");
			item.classList.remove("is-dragged");
			if (onMove && to !== from) onMove(from, to);
			items.forEach((element) => {
				const shift = element.style.translate;
				element.style.translate = "";
				if (shift && element.isConnected && !reducedMotion.matches) {
					element.animate([{ translate: shift }, { translate: "0 0" }], { duration: 150, easing: "ease-out" });
				}
			});
		},
	};
}

function clamp(value, min, max) {
	return Math.min(Math.max(value, min), max);
}

// The nearest ancestor that scrolls, or the page.
function scrollParent(element) {
	for (let node = element.parentElement; node; node = node.parentElement) {
		const { overflowY } = getComputedStyle(node);
		if (/auto|scroll/.test(overflowY) && node.scrollHeight > node.clientHeight) return node;
	}
	return document.scrollingElement;
}

function visibleBounds(scroller) {
	if (scroller === document.scrollingElement) return { top: 0, bottom: innerHeight };
	const box = scroller.getBoundingClientRect();
	return { top: Math.max(box.top, 0), bottom: Math.min(box.bottom, innerHeight) };
}
