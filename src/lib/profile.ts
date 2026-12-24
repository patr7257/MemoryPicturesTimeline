// What a person chooses for themselves on /settings: name, initials and colour.
// Pure, unit tested; the lookups are in profile-queries.ts, the write in
// src/actions/profile.ts.
import { isMissingTable } from "./passport/events";
import { isPaletteKey, PALETTE, type Hex } from "./person-colors";
import { PERSON_NAME_MAX } from "./signup";

export const INITIALS_MAX = 3;

export const COLOR_TAKEN = "Someone else just took that colour. Pick another one.";
export const INITIALS_LATER = "Initials cannot be saved yet. Nothing was changed. Try again later.";
const GENERIC = "Something went wrong. Try again.";

const firstLetter = (word: string | undefined): string => {
  const char = word?.normalize("NFC").match(/[\p{L}\p{Nd}]/u)?.[0] ?? "";
  return Array.from(char.toUpperCase())[0] ?? "";
};

// The first and the last name's letter; the email's without a name.
export function defaultInitials(name: string, email: string): string {
  const letters = name.trim().split(/\s+/).map(firstLetter).filter(Boolean);
  if (letters.length === 0) return firstLetter(email.trim()) || "?";
  return letters.length === 1 ? letters[0] : letters[0] + letters[letters.length - 1];
}

// Null means "none chosen": the default is shown.
export function cleanInitials(raw: unknown): { ok: true; value: string | null } | { ok: false; error: string } {
  const value = typeof raw === "string" ? raw.normalize("NFC").trim().toUpperCase() : "";
  if (value === "") return { ok: true, value: null };
  if (!/^[\p{L}\p{Nd}]+$/u.test(value) || Array.from(value).length > INITIALS_MAX) {
    return { ok: false, error: `Use 1 to ${INITIALS_MAX} letters or digits for your initials` };
  }
  return { ok: true, value };
}

export type ProfileFacts = { email: string; person: { initials: string | null; color: string | null } | null };

// initials and color are undefined when they stay as they are.
export type ProfileChange = { name: string; initials?: string | null; color?: string };

export function planProfileSave(input: unknown, now: ProfileFacts): { ok: true; change: ProfileChange } | { ok: false; error: string } {
  const raw = (input ?? {}) as Record<string, unknown>;
  const name = typeof raw.name === "string" ? raw.name.trim() : "";
  if (!name) return { ok: false, error: "Enter your name" };
  if (name.length > PERSON_NAME_MAX) return { ok: false, error: `Keep your name to ${PERSON_NAME_MAX} characters or fewer` };
  const change: ProfileChange = { name };
  if (now.person === null) return { ok: true, change };

  const initials = cleanInitials(raw.initials);
  if (!initials.ok) return initials;
  // The default is not stored, so it keeps following the name.
  const chosen = initials.value === defaultInitials(name, now.email) ? null : initials.value;
  if (chosen !== now.person.initials) change.initials = chosen;

  if (raw.color !== null && raw.color !== undefined) {
    if (!isPaletteKey(raw.color)) return { ok: false, error: "Unknown colour" };
    if (raw.color !== now.person.color) change.color = raw.color;
  }
  return { ok: true, change };
}

// What a failed save tells the person. 23505: people.color was unique across all
// families, and is until the migration that drops that has run.
export function saveError(err: unknown): string {
  if (isMissingTable(err)) return INITIALS_LATER;
  for (let e = err, i = 0; typeof e === "object" && e !== null && i < 5; e = (e as { cause?: unknown }).cause, i++) {
    if ((e as { code?: unknown }).code === "23505") return COLOR_TAKEN;
  }
  return GENERIC;
}

export type ColorChoice = {
  key: string;
  name: string;
  hex: Hex;
  // Someone in their families has it. takenBy names them only when the viewer may see them.
  taken: boolean;
  takenBy: string | null;
};

export function colorChoices(
  owners: readonly { id: string; color: string | null }[],
  selfId: string,
  visible: readonly { id: string; name: string }[],
): ColorChoice[] {
  const names = new Map(visible.map((p) => [p.id, p.name]));
  return PALETTE.map(({ key, name, hex }) => {
    const owner = owners.find((o) => o.color === key && o.id !== selfId);
    return { key, name, hex, taken: owner !== undefined, takenBy: (owner && names.get(owner.id)) ?? null };
  });
}
