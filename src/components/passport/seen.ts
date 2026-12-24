// What this device has already seen in a passport, so new stamps and a new rank
// can be shown once. Same idea as src/lib/passkey-memory.ts: storage can be
// blocked, then nothing is remembered and nothing breaks.
import type { Stamp } from "@/lib/passport/types";

export type PassportMemory = { stamps: string[]; rank: number };

export const MAX_PRESSED = 3;

export type Reveal = {
  // Stamps to press in, in passport order. Other new ones are simply there.
  press: string[];
  newRank: boolean;
};

const NOTHING: Reveal = { press: [], newRank: false };

export function parsePassportMemory(raw: string | null): PassportMemory | null {
  if (raw === null) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null) return null;
    const { stamps, rank } = value as Record<string, unknown>;
    if (!Array.isArray(stamps) || typeof rank !== "number") return null;
    return { stamps: stamps.filter((s) => typeof s === "string"), rank };
  } catch {
    return null;
  }
}

// Without a memory this is the first visit: it only sets the baseline.
export function planReveal(
  memory: PassportMemory | null,
  stamps: readonly Pick<Stamp, "id">[],
  rank: number,
): Reveal {
  if (memory === null) return NOTHING;
  const seen = new Set(memory.stamps);
  return {
    press: stamps.filter((s) => !seen.has(s.id)).slice(-MAX_PRESSED).map((s) => s.id),
    newRank: rank > memory.rank,
  };
}

const key = (personId: string) => `vt.passport.${personId}`;

export function readPassportMemory(personId: string): PassportMemory | null {
  try {
    return parsePassportMemory(localStorage.getItem(key(personId)));
  } catch {
    return null;
  }
}

export function writePassportMemory(personId: string, memory: PassportMemory): void {
  try {
    localStorage.setItem(key(personId), JSON.stringify(memory));
  } catch {
    // Shown again next time.
  }
}
