// Raw facts to the view one viewer may see. Pure: queries.ts loads, this
// redacts and puts together, and the fixture and the example family use it too.
import { countryStats } from "../countries";
import type { Hex } from "../person-colors";
import { hashCode } from "../scrapbook";
import { challengesFor } from "./challenges";
import { factsBefore, type PersonFacts } from "./facts";
import { rankFor, rankProgress, RANKS } from "./ranks";
import { buildStamps, hasStarted, redactStamps, stampYear, visibleVacations, type VisibleTrips } from "./stamps";
import { DAY_MS, dayOf } from "./time";
import type { PassportView, RankingRow, RankProgress, StampDesign } from "./types";
import { totalXp, xpLines, type RegionOf } from "./xp";

const WEEK_MS = 7 * DAY_MS;

export type PassportPerson = { id: string; name: string; color: Hex };

export type PassportInput = {
  person: PassportPerson & { familyName: string | null };
  isOwn: boolean;
  // The viewer may see what the XP is made of.
  showLines: boolean;
  viewerPersonId: string | null;
  // The people of the active family.
  rankingPeople: readonly PassportPerson[];
  // Holds the person and everyone in rankingPeople.
  facts: ReadonlyMap<string, PersonFacts>;
  // The vacations this viewer may open.
  visible: VisibleTrips;
  now: number;
  designOf: (countryKey: string) => StampDesign;
  regionOf: RegionOf;
};

export function progressOf(facts: PersonFacts, now: number, regionOf: RegionOf): RankProgress {
  return rankProgress(totalXp(xpLines(facts, now, regionOf)));
}

// From the id alone, so it never changes and says nothing.
export const passportNo = (personId: string): string =>
  `VT${String(hashCode(`passport:${personId}`) % 10_000_000).padStart(7, "0")}`;

function rankingRow(person: PassportPerson, facts: PersonFacts, input: PassportInput): RankingRow {
  const { now, regionOf } = input;
  const xp = totalXp(xpLines(facts, now, regionOf));
  const before = totalXp(xpLines(factsBefore(facts, now - WEEK_MS), now, regionOf));
  return {
    personId: person.id,
    name: person.name,
    color: person.color,
    xp,
    weekXp: Math.max(0, xp - before),
    rank: rankFor(xp),
    countries: new Set(buildStamps(facts, dayOf(now)).map((s) => s.countryKey)).size,
    isViewer: person.id === input.viewerPersonId,
  };
}

export function buildPassportView(input: PassportInput): PassportView {
  const { person, now, visible } = input;
  const facts = input.facts.get(person.id);
  if (!facts) throw new Error("No facts for the person of this passport");
  const today = dayOf(now);
  const stamps = redactStamps(facts, visible, today);
  const keys = [...new Set(stamps.map((s) => s.countryKey))];
  const stats = countryStats(keys);
  const years = stamps.map(stampYear).filter((y) => y !== null);
  const lines = xpLines(facts, now, input.regionOf);
  return {
    person: {
      id: person.id,
      name: person.name,
      color: person.color,
      familyName: person.familyName,
      passportNo: passportNo(person.id),
      travellingSince: years[0] ?? null,
    },
    isOwn: input.isOwn,
    stamps,
    designs: Object.fromEntries(keys.map((k) => [k, input.designOf(k)])),
    stats: {
      countries: keys.length,
      continents: stats.continents.filter((c) => c.visited > 0).length,
      vacations: visibleVacations(facts.vacations, visible).filter((v) => hasStarted(v, today)).length,
      worldPercent: stats.percent,
    },
    continents: stats.continents,
    progress: rankProgress(totalXp(lines)),
    ranks: RANKS,
    xpLines: input.showLines ? lines : null,
    challenges: input.showLines ? challengesFor(facts, today.slice(0, 7), now) : null,
    ranking: input.rankingPeople
      .flatMap((p) => {
        const f = input.facts.get(p.id);
        return f ? [rankingRow(p, f, input)] : [];
      })
      .sort((a, b) => b.xp - a.xp || a.name.localeCompare(b.name) || (a.personId < b.personId ? -1 : 1)),
  };
}
