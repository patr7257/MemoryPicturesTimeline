// Pure navigation model: which tabs exist and which section a pathname is in.
// Kept free of React so it is unit tested (see nav.test.ts).
import { DEMO_PREFIX } from "./demo/ids";

export type NavSection =
  | "timeline"
  | "vacations"
  | "upload"
  | "passport"
  | "map"
  | "countries"
  | "family"
  | "admin"
  | "settings";

export type TabKey = "timeline" | "vacations" | "passport" | "map" | "countries";

export type NavTab = { key: TabKey; href: `/${TabKey}`; label: string };

// The main pages, the same on a computer and a phone. Uploading, the family,
// Admin and Settings are in the menu behind the avatar.
export const NAV_TABS: readonly NavTab[] = [
  { key: "timeline", href: "/timeline", label: "Timeline" },
  { key: "vacations", href: "/vacations", label: "Vacations" },
  { key: "passport", href: "/passport", label: "Passport" },
  { key: "map", href: "/map", label: "Map" },
  { key: "countries", href: "/countries", label: "Countries" },
];

// The tab a section highlights: uploading belongs to Vacations. A section that
// is no tab matches none.
export function tabSection(section: NavSection | null): NavSection | null {
  return section === "upload" ? "vacations" : section;
}

// The sections behind the avatar, which is highlighted on them instead of a tab.
export function inAccountMenu(section: NavSection | null): boolean {
  return section === "family" || section === "admin" || section === "settings";
}

// On these pages the bottom bar is the settings menu.
export function inSettings(pathname: string): boolean {
  return pathname === "/settings" || pathname.startsWith("/settings/");
}

// Where "Back" in the settings menu goes: the last page seen outside settings,
// with its query, else the timeline. The value comes from browser storage, so
// anything that is not a known page of this site is ignored.
export function settingsBackHref(last: string | null): string {
  if (!last || !last.startsWith("/") || last.startsWith("//")) return "/timeline";
  const section = activeSection(last);
  return section && section !== "settings" ? last : "/timeline";
}

// "Start slideshow" keeps the people filter of the page it is started from.
export function slideshowHref(search: string): "/slideshow" | `/slideshow?${string}` {
  const from = new URLSearchParams(search);
  const kept = new URLSearchParams();
  for (const person of from.getAll("person")) kept.append("person", person);
  const match = from.get("match");
  if (match) kept.set("match", match);
  const query = kept.toString();
  return query ? `/slideshow?${query}` : "/slideshow";
}

// The pages of /settings, in order.
export const SETTINGS_TABS = [
  { href: "/settings", label: "Profile" },
  { href: "/settings/family", label: "Active family" },
  { href: "/settings/security", label: "Sign-in" },
  { href: "/settings/notifications", label: "Notifications" },
  { href: "/settings/subscription", label: "Subscription" },
] as const;

const ROOTS: ReadonlyArray<[string, NavSection]> = [
  ["timeline", "timeline"],
  ["slideshow", "timeline"],
  ["vacations", "vacations"],
  ["trips", "vacations"],
  ["upload", "upload"],
  ["unsorted", "upload"],
  ["passport", "passport"],
  ["map", "map"],
  ["countries", "countries"],
  ["family", "family"],
  ["people", "family"],
  ["members", "family"],
  ["admin", "admin"],
  ["settings", "settings"],
  ["notifications", "settings"],
  ["account", "settings"],
];

// The page of the app that a page of the example shows: "/demo/map" is "/map".
// Any other address is returned as it is.
export function appPath(pathname: string): string {
  if (pathname === DEMO_PREFIX) return "/";
  return pathname.startsWith(`${DEMO_PREFIX}/`) ? pathname.slice(DEMO_PREFIX.length) : pathname;
}

export function activeSection(pathname: string): NavSection | null {
  const path = pathname.split(/[?#]/)[0];
  const first = path.split("/").filter(Boolean)[0];
  if (!first) return "timeline";
  return ROOTS.find(([root]) => root === first)?.[1] ?? null;
}

// Black or white, whichever reads better on a "#rrggbb" background (WCAG contrast).
export function textOn(hex: string): "#000000" | "#ffffff" {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const c = parseInt(hex.slice(at, at + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const light = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return 1.05 / (light + 0.05) > (light + 0.05) / 0.05 ? "#ffffff" : "#000000";
}

// First letter for the avatar: name first, then email, "?" as a last resort.
export function viewerInitial(name: string, email: string): string {
  const source = name.trim() || email.trim();
  return source ? source.charAt(0).toUpperCase() : "?";
}
