// Font Awesome icons offered for the shortcuts, and the icon suggested for
// an address. Generic icons have a translated label (shortcuts.icons.*),
// brands keep their own name.

export const DEFAULT_ICON = "fa-solid fa-globe";

export const ICONS = [
	{ icon: "fa-solid fa-calendar-days", label: "calendar" },
	{ icon: "fa-solid fa-envelope", label: "mail" },
	{ icon: "fa-solid fa-stopwatch", label: "stopwatch" },
	{ icon: "fa-solid fa-list-check", label: "tasks" },
	{ icon: "fa-solid fa-note-sticky", label: "note" },
	{ icon: "fa-solid fa-folder-open", label: "folder" },
	{ icon: "fa-solid fa-file-lines", label: "document" },
	{ icon: "fa-solid fa-book", label: "book" },
	{ icon: "fa-solid fa-newspaper", label: "news" },
	{ icon: "fa-solid fa-music", label: "music" },
	{ icon: "fa-solid fa-video", label: "video" },
	{ icon: "fa-solid fa-camera", label: "photo" },
	{ icon: "fa-solid fa-cart-shopping", label: "shopping" },
	{ icon: "fa-solid fa-briefcase", label: "work" },
	{ icon: "fa-solid fa-building-columns", label: "bank" },
	{ icon: "fa-solid fa-chart-line", label: "chart" },
	{ icon: "fa-solid fa-code", label: "code" },
	{ icon: "fa-solid fa-graduation-cap", label: "learning" },
	{ icon: "fa-solid fa-lightbulb", label: "idea" },
	{ icon: "fa-solid fa-palette", label: "design" },
	{ icon: "fa-solid fa-dumbbell", label: "sport" },
	{ icon: "fa-solid fa-house", label: "home" },
	{ icon: "fa-solid fa-plane", label: "travel" },
	{ icon: DEFAULT_ICON, label: "website" },
	{ icon: "fa-brands fa-google", name: "Google" },
	{ icon: "fa-brands fa-google-drive", name: "Google Drive" },
	{ icon: "fa-brands fa-github", name: "GitHub" },
	{ icon: "fa-brands fa-gitlab", name: "GitLab" },
	{ icon: "fa-brands fa-linkedin", name: "LinkedIn" },
	{ icon: "fa-brands fa-youtube", name: "YouTube" },
	{ icon: "fa-brands fa-spotify", name: "Spotify" },
	{ icon: "fa-brands fa-slack", name: "Slack" },
	{ icon: "fa-brands fa-figma", name: "Figma" },
	{ icon: "fa-brands fa-trello", name: "Trello" },
	{ icon: "fa-brands fa-discord", name: "Discord" },
	{ icon: "fa-brands fa-whatsapp", name: "WhatsApp" },
	{ icon: "fa-brands fa-instagram", name: "Instagram" },
	{ icon: "fa-brands fa-x-twitter", name: "X" },
	{ icon: "fa-brands fa-facebook", name: "Facebook" },
	{ icon: "fa-brands fa-reddit-alien", name: "Reddit" },
	{ icon: "fa-brands fa-amazon", name: "Amazon" },
	{ icon: "fa-brands fa-dropbox", name: "Dropbox" },
	{ icon: "fa-brands fa-wordpress", name: "WordPress" },
	{ icon: "fa-brands fa-medium", name: "Medium" },
	{ icon: "fa-brands fa-pinterest", name: "Pinterest" },
	{ icon: "fa-brands fa-twitch", name: "Twitch" },
	{ icon: "fa-brands fa-stack-overflow", name: "Stack Overflow" },
	{ icon: "fa-brands fa-microsoft", name: "Microsoft" },
];

// Domain → icon. A domain also matches its subdomains, and the longest
// match wins (mail.google.com before google.com).
const ICON_BY_DOMAIN = {
	"calendar.google.com": "fa-solid fa-calendar-days",
	"mail.google.com": "fa-solid fa-envelope",
	"drive.google.com": "fa-brands fa-google-drive",
	"docs.google.com": "fa-brands fa-google-drive",
	"google.com": "fa-brands fa-google",
	"google.fr": "fa-brands fa-google",
	"clockify.me": "fa-solid fa-stopwatch",
	"github.com": "fa-brands fa-github",
	"gitlab.com": "fa-brands fa-gitlab",
	"linkedin.com": "fa-brands fa-linkedin",
	"youtube.com": "fa-brands fa-youtube",
	"youtu.be": "fa-brands fa-youtube",
	"spotify.com": "fa-brands fa-spotify",
	"slack.com": "fa-brands fa-slack",
	"figma.com": "fa-brands fa-figma",
	"trello.com": "fa-brands fa-trello",
	"discord.com": "fa-brands fa-discord",
	"whatsapp.com": "fa-brands fa-whatsapp",
	"instagram.com": "fa-brands fa-instagram",
	"x.com": "fa-brands fa-x-twitter",
	"twitter.com": "fa-brands fa-x-twitter",
	"facebook.com": "fa-brands fa-facebook",
	"reddit.com": "fa-brands fa-reddit-alien",
	"amazon.com": "fa-brands fa-amazon",
	"amazon.fr": "fa-brands fa-amazon",
	"dropbox.com": "fa-brands fa-dropbox",
	"wordpress.com": "fa-brands fa-wordpress",
	"medium.com": "fa-brands fa-medium",
	"pinterest.com": "fa-brands fa-pinterest",
	"pinterest.fr": "fa-brands fa-pinterest",
	"twitch.tv": "fa-brands fa-twitch",
	"stackoverflow.com": "fa-brands fa-stack-overflow",
	"microsoft.com": "fa-brands fa-microsoft",
	"office.com": "fa-brands fa-microsoft",
};

// url: a full address, or null. Returns the icon suggested for it.
export function guessIcon(url) {
	if (!url) return DEFAULT_ICON;
	const host = new URL(url).hostname.replace(/^www\./, "");
	const match = Object.keys(ICON_BY_DOMAIN)
		.filter((domain) => host === domain || host.endsWith(`.${domain}`))
		.sort((a, b) => b.length - a.length)[0];
	return match ? ICON_BY_DOMAIN[match] : DEFAULT_ICON;
}
