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

export type NavTab = {
  key: NavSection;
  href:
    | "/timeline"
    | "/vacations"
    | "/upload"
    | "/passport"
    | "/map"
    | "/countries"
    | "/family"
    | "/admin";
  label: string;
};

// Desktop tab order. "Upload images" is the emphasised primary action.
// Settings is not a tab: it is behind the avatar.
export const NAV_TABS: readonly NavTab[] = [
  { key: "timeline", href: "/timeline", label: "Timeline" },
  { key: "vacations", href: "/vacations", label: "Vacations" },
  { key: "upload", href: "/upload", label: "Upload images" },
  { key: "passport", href: "/passport", label: "Passport" },
  { key: "map", href: "/map", label: "Map" },
  { key: "countries", href: "/countries", label: "Countries" },
  { key: "family", href: "/family", label: "Family" },
];

// Super admins only, desktop bar only (never the phone tab bar).
export const ADMIN_TAB: NavTab = { key: "admin", href: "/admin", label: "Admin" };

// The desktop tabs for a role: the admin tab comes last.
export function desktopTabs(role: string): readonly NavTab[] {
  return role === "super_admin" ? [...NAV_TABS, ADMIN_TAB] : NAV_TABS;
}

// The phone's bottom bar: the main pages. Uploading is a button on Vacations and
// in the account menu there, and super admins get no Admin on a phone.
export const PHONE_TABS: readonly NavTab[] = NAV_TABS.filter((tab) => tab.key !== "upload");

// The tab the bottom bar highlights: uploading belongs to Vacations there.
export function phoneSection(section: NavSection | null): NavSection | null {
  return section === "upload" ? "vacations" : section;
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
  { href: "/settings/family", label: "My family" },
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

// First letter for the avatar: name first, then email, "?" as a last resort.
export function viewerInitial(name: string, email: string): string {
  const source = name.trim() || email.trim();
  return source ? source.charAt(0).toUpperCase() : "?";
}
