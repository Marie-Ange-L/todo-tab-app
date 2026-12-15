// Tells the blocks when the minute and the day change.
// Each tick is aligned on the real clock again: timers drift, are slowed down
// in background tabs and stop while the computer sleeps. When the page becomes
// visible again, it catches up at once.

const minuteListeners = new Set();
const dayListeners = new Set();

let currentDay = new Date().toDateString();
let timer = null;

function tick() {
	const now = new Date();
	minuteListeners.forEach((listener) => listener(now));

	const day = now.toDateString();
	if (day !== currentDay) {
		currentDay = day;
		dayListeners.forEach((listener) => listener(now));
	}
	scheduleNextTick();
}

function scheduleNextTick() {
	clearTimeout(timer);
	const now = new Date();
	const untilNextMinute = 60_000 - (now.getSeconds() * 1000 + now.getMilliseconds());
	timer = setTimeout(tick, untilNextMinute + 20); // a little late rather than early
}

function start() {
	if (timer !== null) return;
	scheduleNextTick();
	document.addEventListener("visibilitychange", () => {
		if (!document.hidden) tick();
	});
}

// listener(now) runs at the start of every minute.
export function onMinuteChange(listener) {
	minuteListeners.add(listener);
	start();
}

// listener(now) runs when the date changes (at midnight, or when the page
// comes back after the computer slept through it).
export function onDayChange(listener) {
	dayListeners.add(listener);
	start();
}
