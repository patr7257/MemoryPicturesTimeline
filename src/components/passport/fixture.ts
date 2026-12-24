// Invented passports for tests and for looking at the page without a database.
import type { PassportView, RankingRow, Stamp, StampDesign } from "@/lib/passport/types";
import { hashCode } from "../../lib/scrapbook";

const PLACES: [key: string, name: string, code2: string, code3: string, place: string][] = [
  ["208", "Denmark", "DK", "DNK", "Ærøskøbing"],
  ["752", "Sweden", "SE", "SWE", "Sälen"],
  ["276", "Germany", "DE", "DEU", "Berlin"],
  ["250", "France", "FR", "FRA", "Paris"],
  ["724", "Spain", "ES", "ESP", "Barcelona"],
  ["380", "Italy", "IT", "ITA", "Rome"],
  ["300", "Greece", "GR", "GRC", "Santorini"],
  ["826", "United Kingdom", "GB", "GBR", "London"],
  ["840", "United States of America", "US", "USA", "New York"],
  ["764", "Thailand", "TH", "THA", "Bangkok"],
  ["352", "Iceland", "IS", "ISL", "Reykjavik"],
  ["392", "Japan", "JP", "JPN", "Kyoto"],
  ["620", "Portugal", "PT", "PRT", "Lisbon"],
  ["578", "Norway", "NO", "NOR", "Bergen"],
  ["504", "Morocco", "MA", "MAR", "Marrakech"],
  ["124", "Canada", "CA", "CAN", "Banff"],
  ["152", "Chile", "CL", "CHL", "Puerto Natales"],
  ["191", "Croatia", "HR", "HRV", "Split"],
  ["070", "Bosnia and Herzegovina", "BA", "BIH", "Mostar"],
  ["234", "Faroe Islands", "FO", "FRO", "Tórshavn"],
];

export const RANKS = [
  "Daydreamer",
  "Day Tripper",
  "Weekender",
  "Backpacker",
  "Wanderer",
  "Voyager",
  "Pathfinder",
  "Navigator",
  "World Traveller",
  "Living Legend",
].map((name, i) => ({
  level: i + 1,
  name,
  xpFrom: [0, 250, 750, 1500, 3000, 5000, 8000, 12000, 18000, 25000][i],
}));

// Spread over the years from 1998, every seventh one marked by hand.
export function fixtureStamps(count: number): Stamp[] {
  const visits = new Map<string, number>();
  return Array.from({ length: count }, (_, i) => {
    const [countryKey, countryName, , , place] = PLACES[(i * 7) % PLACES.length];
    const visit = (visits.get(countryKey) ?? 0) + 1;
    visits.set(countryKey, visit);
    const year = 1998 + Math.floor((i * 28) / Math.max(1, count));
    const date = `${year}-${String((i % 12) + 1).padStart(2, "0")}-${String(((i * 5) % 27) + 1).padStart(2, "0")}`;
    const byHand = i % 7 === 6;
    const id = `trip-${i}:${countryKey}`;
    return {
      id,
      countryKey,
      countryName,
      date: byHand ? { kind: "year", year } : { kind: "day", date },
      place: byHand ? null : place,
      visit,
      variant: hashCode(id),
      trip: byHand
        ? null
        : {
            id: `trip-${i}`,
            title: i === 1 ? "Skiferie i Sälen med hele familien, Bedstemor Åse og naboens tre børn" : `Summer in ${place}`,
            startDate: date,
            endDate: i % 3 ? date.replace(/-\d\d$/, "-28") : null,
          },
    };
  });
}

const designs: Record<string, StampDesign> = Object.fromEntries(
  PLACES.map(([key, , code2, code3], i) => [
    key,
    { code2, code3, frame: i % 4, ink: (i * 3) % 8, motif: null, shape: null },
  ]),
);

const FAMILY: [name: string, color: RankingRow["color"], xp: number, weekXp: number, countries: number][] = [
  ["Inger", "#0076c1", 9120, 0, 31],
  ["Maja", "#a33200", 6340, 60, 18],
  ["Søren Kjærgård-Østergaard", "#1e8526", 5210, 210, 15],
  ["Freja", "#e88761", 2380, 10, 9],
  ["Emil", "#a4af0a", 410, 0, 3],
];

export function fixtureView(count: number, change: Partial<PassportView> & { name?: string; xp?: number } = {}): PassportView {
  const { name = "Maja Holm", xp = count === 0 ? 0 : 6340, ...rest } = change;
  const stamps = fixtureStamps(count);
  const rank = [...RANKS].reverse().find((r) => xp >= r.xpFrom) ?? RANKS[0];
  const next = RANKS[rank.level] ?? null;
  const countries = new Set(stamps.map((s) => s.countryKey)).size;
  const some = (n: number) => (count === 0 ? 0 : n);
  return {
    person: {
      id: "person-maja",
      name,
      color: "#a33200",
      familyName: "The Holm family",
      passportNo: "VT 0427 1998",
      travellingSince: count === 0 ? null : 1998,
    },
    isOwn: true,
    stamps,
    designs,
    stats: { countries, continents: some(5), vacations: count, worldPercent: Math.round((countries / 193) * 100) },
    continents: [
      { continent: "Europe", visited: some(13), total: 45 },
      { continent: "Asia", visited: some(2), total: 48 },
      { continent: "North America", visited: some(2), total: 23 },
      { continent: "Africa", visited: some(1), total: 54 },
      { continent: "South America", visited: some(1), total: 12 },
      { continent: "Oceania", visited: 0, total: 14 },
      { continent: "Antarctica", visited: 0, total: 0 },
    ],
    progress: {
      xp,
      rank,
      next,
      xpToNext: next ? next.xpFrom - xp : 0,
      share: next ? (xp - rank.xpFrom) / (next.xpFrom - rank.xpFrom) : 1,
    },
    ranks: RANKS,
    xpLines: [
      { rule: "country", group: "travel", label: "New countries", detail: "18 x 100", xp: some(1800) },
      { rule: "continent", group: "travel", label: "New continents", detail: "5 x 300", xp: some(1500) },
      { rule: "vacation", group: "travel", label: "Vacations with photos", detail: "24 x 50, at most 12 a year", xp: some(1200) },
      { rule: "photo", group: "memories", label: "Photos you added", detail: "612 x 2", xp: some(1224) },
      { rule: "note", group: "memories", label: "Notes and captions", detail: "62 x 5", xp: some(310) },
      { rule: "passkey", group: "memories", label: "Notifications", detail: "100 while they are on", xp: 0 },
      { rule: "open", group: "activity", label: "Opened the app on a new day", detail: "3 x 2", xp: some(6) },
      { rule: "slideshow", group: "activity", label: "Watched a slideshow to the end", detail: "15, once a week", xp: 0 },
    ],
    challenges: [
      { key: "notes", label: "Add a note to 3 old photos", done: 3, goal: 3, xp: 50 },
      { key: "places", label: "Place 5 photos on the map", done: 2, goal: 5, xp: 50 },
      { key: "finish", label: "Finish a vacation: cover, end date, place and description", done: 0, goal: 1, xp: 50 },
    ],
    ranking: FAMILY.map(([who, color, points, weekXp, n], i) => ({
      personId: `person-${i}`,
      name: who,
      color,
      xp: points,
      weekXp,
      rank: [...RANKS].reverse().find((r) => points >= r.xpFrom) ?? RANKS[0],
      countries: n,
      isViewer: who === "Maja",
    })),
    ...rest,
  };
}
