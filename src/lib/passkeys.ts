// Pure display helpers for the passkey list on /settings/security.

export function passkeyLabel(name: string | null | undefined): string {
  const trimmed = name?.trim();
  return trimmed ? trimmed : "Unnamed passkey";
}

// Fixed locale and time zone so the server render and the client render
// produce identical text (no hydration mismatch).
const addedFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Europe/Copenhagen",
});

export function formatAdded(value: Date | string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? "" : addedFormat.format(date);
}

export function deviceHint(
  deviceType: string | null | undefined,
  backedUp: boolean | null | undefined,
): string {
  if (deviceType === "multiDevice") {
    return backedUp ? "Synced across your devices" : "Can sync across devices";
  }
  if (deviceType === "singleDevice") return "Stored on one device";
  return "";
}

export function isLastPasskey(count: number): boolean {
  return count === 1;
}

// ---------- the offer to create a passkey after a login by mail ----------

// What this browser remembers per login. No site can ask a device "do you hold
// a passkey for me?", so the browser notes when one was made or used here.
export type PasskeyMemory = { here?: boolean; askAfter?: number };

export const ASK_AGAIN_MS = 30 * 24 * 60 * 60 * 1000;

// hasPasskeys: the login has at least one on the server. Without any, a note
// that one is here is out of date (deleted, or made on the old address).
export function shouldOfferPasskey(memory: PasskeyMemory, hasPasskeys: boolean, now: number): boolean {
  if (memory.here && hasPasskeys) return false;
  return memory.askAfter === undefined || now >= memory.askAfter;
}

// Anything unreadable counts as nothing remembered.
export function parsePasskeyMemory(raw: string | null): PasskeyMemory {
  try {
    const v: unknown = JSON.parse(raw ?? "{}");
    if (typeof v !== "object" || v === null) return {};
    const { here, askAfter } = v as Record<string, unknown>;
    return {
      ...(here === true ? { here } : {}),
      ...(typeof askAfter === "number" ? { askAfter } : {}),
    };
  } catch {
    return {};
  }
}

// A name for the list in Settings, so nobody has to type one.
export function deviceName(ua: string, maxTouchPoints: number): string {
  if (/iPhone/.test(ua)) return "iPhone";
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && maxTouchPoints > 1)) return "iPad";
  if (/Android/.test(ua)) return "Android";
  if (/Macintosh/.test(ua)) return "Mac";
  if (/Windows/.test(ua)) return "Windows PC";
  return "This device";
}
