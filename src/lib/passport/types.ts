// The contract of the passport: what the server hands to /passport and what the
// rules (stamps.ts, xp.ts, ranks.ts) produce. Plain JSON values only, so the
// bundled iPhone app and the example family can use the same shapes.
import type { Hex } from "@/lib/person-colors";

// A day comes from a vacation, a year from a country marked by hand.
export type StampDate =
  | { kind: "day"; date: string } // YYYY-MM-DD
  | { kind: "year"; year: number }
  | { kind: "none" };

export type Stamp = {
  // Stable: from the vacation id and the country key, or the country key alone.
  id: string;
  countryKey: string;
  countryName: string;
  date: StampDate;
  // The place as printed on the stamp, null when it is unknown or hidden.
  place: string | null;
  // 1 for the first visit the viewer can see, then 2, 3 and so on.
  visit: number;
  // Stable pseudo random number for tilt, wear and position.
  variant: number;
  // Null when the stamp has no vacation behind it that the viewer may open.
  trip: { id: string; title: string; startDate: string; endDate: string | null } | null;
};

// How a country's stamp is drawn. From the stamp catalog.
export type StampDesign = {
  code2: string | null;
  code3: string | null;
  // Index of one of the frame templates and of one of the ink colours.
  frame: number;
  ink: number;
  // Key of a hand drawn motif, null while the silhouette alone is used.
  motif: string | null;
  // SVG path in a 100 by 100 box, null when the country has no shape.
  shape: string | null;
};

export type Rank = { level: number; name: string; xpFrom: number };

export type RankProgress = {
  xp: number;
  rank: Rank;
  // Null at the highest rank.
  next: Rank | null;
  xpToNext: number;
  // 0 to 1 within the current rank, 1 at the highest.
  share: number;
};

export type XpGroup = "travel" | "memories" | "activity";

// One line of "how you earn XP": what gave how much. xp 0 lines are kept, they
// show what is still possible.
export type XpLine = { rule: string; group: XpGroup; label: string; detail: string; xp: number };

export type Challenge = { key: string; label: string; done: number; goal: number; xp: number };

export type ContinentProgress = { continent: string; visited: number; total: number };

export type RankingRow = {
  personId: string;
  name: string;
  color: Hex;
  xp: number;
  // XP from what was added in the last seven days.
  weekXp: number;
  rank: Rank;
  countries: number;
  isViewer: boolean;
};

export type PassportView = {
  person: {
    id: string;
    name: string;
    color: Hex;
    familyName: string | null;
    // Printed on the identity page, derived from the id, no real document number.
    passportNo: string;
    // The year of the first stamp, or null.
    travellingSince: number | null;
  };
  isOwn: boolean;
  // In passport order. Redacted for this viewer.
  stamps: Stamp[];
  // Only the countries in `stamps`, by country key.
  designs: Record<string, StampDesign>;
  stats: { countries: number; continents: number; vacations: number; worldPercent: number };
  continents: ContinentProgress[];
  progress: RankProgress;
  ranks: readonly Rank[];
  // Null when the viewer may see the total but not what it is made of.
  xpLines: XpLine[] | null;
  challenges: Challenge[] | null;
  // The active family, highest XP first.
  ranking: RankingRow[];
};
