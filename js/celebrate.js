// A small reward when a task is checked: one emoji, picked at random, pops
// out of the check and plays one of a few short animations, also picked at
// random. Skipped when the system asks for less motion.

const EMOJIS = ["💪", "🤘", "👌", "🙌", "👏"];
const DURATION = 1600; // ms
const FADE_FROM = 0.75; // share of the animation after which it fades out
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

const pick = (list) => list[Math.floor(Math.random() * list.length)];

// One keyframe: offset from the check in px, size, tilt in degrees. Every
// keyframe lists the same functions so they blend smoothly.
const frame = (x, y, scale, rotate = 0, offset) => ({
	transform: `translate(${x}px, ${y}px) scale(${scale}) rotate(${rotate}deg)`,
	...(offset === undefined ? {} : { offset }),
});

// Each animation starts at size 0 on the check. side is 1 or -1, so the
// ones that lean go either way.
const ANIMATIONS = [
	// Jump: up, then down on one side.
	(side) => [
		frame(0, 0, 0),
		frame(side * 12, -46, 1.2, 0, 0.3),
		frame(side * 28, -32, 1, side * 20, 0.6),
		frame(side * 36, -6, 0.9, side * 30),
	],
	// Spin: one turn while rising.
	(side) => [frame(0, 0, 0), frame(0, -30, 1.2, side * 180, 0.4), frame(0, -56, 1, side * 360)],
	// Wiggle: rocks from side to side while rising.
	() => [
		frame(0, 0, 0),
		frame(0, -16, 1.2, 0, 0.15),
		frame(0, -24, 1.1, -18, 0.3),
		frame(0, -32, 1.1, 18, 0.45),
		frame(0, -40, 1.1, -14, 0.6),
		frame(0, -46, 1.1, 10, 0.75),
		frame(0, -52, 1, 0),
	],
	// Zoom: grows big, then shrinks a little.
	() => [frame(0, -10, 0), frame(0, -24, 1.7, 0, 0.3), frame(0, -28, 1.4, 0, 0.6), frame(0, -30, 1.5, 0)],
	// Float: drifts up in an S.
	(side) => [
		frame(0, 0, 0),
		frame(side * 10, -18, 1.1, side * 10, 0.25),
		frame(-side * 10, -38, 1, -side * 10, 0.6),
		frame(side * 6, -60, 0.9, side * 6),
	],
];

// check: where the check box was when it was clicked (DOMRect).
export function celebrate(check) {
	if (reducedMotion.matches) return;

	const emoji = document.createElement("span");
	emoji.className = "celebration";
	emoji.setAttribute("aria-hidden", "true");
	emoji.textContent = pick(EMOJIS);
	emoji.style.left = `${check.left + check.width / 2}px`;
	emoji.style.top = `${check.top + check.height / 2}px`;
	document.body.append(emoji);

	const timing = { duration: DURATION, fill: "both" };
	emoji.animate(pick(ANIMATIONS)(pick([1, -1])), { ...timing, easing: "cubic-bezier(0.2, 0.8, 0.4, 1)" });
	emoji
		.animate([{ opacity: 1 }, { opacity: 1, offset: FADE_FROM }, { opacity: 0 }], timing)
		.finished.finally(() => emoji.remove());
}
