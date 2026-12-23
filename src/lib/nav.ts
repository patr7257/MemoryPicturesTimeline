// Pure navigation model: which tabs exist and which section a pathname is in.
// Kept free of React so it is unit tested (see nav.test.ts).

export type NavSection =
  | "timeline"
  | "vacations"
  | "upload"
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
    | "/map"
    | "/countries"
    | "/family"
    | "/admin";
  label: string;
};

// Desktop tab order. "Add photos" (upload) is the emphasised primary action.
// Settings is not a tab: it is behind the avatar.
export const NAV_TABS: readonly NavTab[] = [
  { key: "timeline", href: "/timeline", label: "Timeline" },
  { key: "vacations", href: "/vacations", label: "Vacations" },
  { key: "upload", href: "/upload", label: "Add photos" },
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
