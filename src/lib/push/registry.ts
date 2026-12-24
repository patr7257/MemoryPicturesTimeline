// Notification type registry: the single source for the preferences UI, the
// API validation and the dispatcher. The switch is about push only: the bell
// (src/lib/notifications) lists every type. A missing notification_prefs row means
// "use defaultEnabled". Adding a type is one entry here, no migration.
export type NotificationTypeDef = {
  label: string;
  description: string;
  defaultEnabled: boolean;
  userCanDisable: boolean;
};

export const NOTIFICATION_TYPES = {
  photos_added: {
    label: "New photos",
    description: "When someone adds photos to a vacation.",
    defaultEnabled: true,
    userCanDisable: true,
  },
  trip_created: {
    label: "New vacations",
    description: "When someone creates a new vacation.",
    defaultEnabled: true,
    userCanDisable: true,
  },
  trip_shared: {
    label: "Shared with you",
    description: "When a vacation is shared with you, or you are tagged on one.",
    defaultEnabled: true,
    userCanDisable: true,
  },
  note_added: {
    label: "New notes",
    description: "When someone writes a note on your photo or on a vacation you were on.",
    defaultEnabled: true,
    userCanDisable: true,
  },
  family_joined: {
    label: "New in the family",
    description: "When someone joins your family.",
    defaultEnabled: true,
    userCanDisable: true,
  },
  // Off: it often follows something you just did in the app yourself.
  passport: {
    label: "Stamps and ranks",
    description: "When you get a new stamp in your passport or reach a new rank.",
    defaultEnabled: false,
    userCanDisable: true,
  },
  on_this_day: {
    label: "On this day",
    description: "A daily reminder when a vacation happened on today's date in an earlier year.",
    defaultEnabled: true,
    userCanDisable: true,
  },
} as const satisfies Record<string, NotificationTypeDef>;

export type NotificationType = keyof typeof NOTIFICATION_TYPES;

export const NOTIFICATION_TYPE_KEYS = Object.keys(NOTIFICATION_TYPES) as NotificationType[];

export function isNotificationType(value: unknown): value is NotificationType {
  return typeof value === "string" && Object.hasOwn(NOTIFICATION_TYPES, value);
}

export type PrefRow = { type: string; enabled: boolean };

// Effective preference for one type from the user's saved rows.
export function effectivePref(type: NotificationType, rows: PrefRow[]): boolean {
  const def: NotificationTypeDef = NOTIFICATION_TYPES[type];
  if (!def.userCanDisable) return true;
  const row = rows.find((r) => r.type === type);
  return row ? row.enabled : def.defaultEnabled;
}

export function effectivePrefs(rows: PrefRow[]): Record<NotificationType, boolean> {
  const out = {} as Record<NotificationType, boolean>;
  for (const t of NOTIFICATION_TYPE_KEYS) out[t] = effectivePref(t, rows);
  return out;
}
