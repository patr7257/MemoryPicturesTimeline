// Facts to XP. Pure. XP_RULES is the one table of values and caps.
import { countryByKey } from "../country-catalog";
import { CHALLENGE_XP, finishedChallenges } from "./challenges";
import { NOTIFICATIONS_PER_DAY, type XpEventKind } from "./events";
import type { PersonFacts, VacationFact, XpEventFact } from "./facts";
import { buildStamps, countriesOf, hasStarted } from "./stamps";
import { dayOf, nextWeek, weekOf } from "./time";
import type { XpGroup, XpLine } from "./types";

export const XP_RULES = {
  countrySeen: 100,
  countryMarked: 50,
  maxMarked: 50,
  continent: 300,
  region: 50,
  vacation: 50,
  maxVacationsPerYear: 12,
  comeBack: 25,
  maxComeBacks: 4,
  groupVacation: 10,
  groupSize: 3,
  decade: 100,
  milestones: [
    [5, 100],
    [10, 200],
    [25, 500],
    [50, 1000],
    [100, 2500],
  ],
  photo: 2,
  maxPhotosPerVacation: 50,
  note: 5,
  maxNotesPerVacation: 10,
  completeVacation: 40,
  notificationsOn: 100,
  passkey: 100,
  relative: 100,
  maxRelatives: 5,
  notificationOpen: 10,
  appOpen: 2,
  onThisDay: 5,
  firstView: 5,
  slideshow: 15,
  streak: 40,
  streakWeeks: 4,
  weeklyCap: 50,
  discovery: 25,
} as const;

const R = XP_RULES;

const DISCOVERIES: readonly XpEventKind[] = [
  "globe_flight",
  "map_opened",
  "slideshow_finished",
  "cast_connected",
  "map_shared",
  "vacation_shared",
  "postcard_turned",
  "how_it_works",
];

export type RegionOf = (countryKey: string) => string | null;

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const tally = <T,>(rows: Iterable<T>): Map<T, number> => {
  const out = new Map<T, number>();
  for (const r of rows) out.set(r, (out.get(r) ?? 0) + 1);
  return out;
};
const cappedSum = (counts: Iterable<number>, max: number) => {
  let sum = 0;
  for (const n of counts) sum += Math.min(n, max);
  return sum;
};
const yearOf = (v: VacationFact) => Number(v.startDate.slice(0, 4));

type Line = Omit<XpLine, "group">;
const inGroup = (group: XpGroup, lines: Line[]): XpLine[] => lines.map((l) => ({ ...l, group }));

function travelLines(facts: PersonFacts, today: string, regionOf: RegionOf): Line[] {
  const started = facts.vacations.filter((v) => hasStarted(v, today));
  const visited = new Set(facts.visited.map((r) => r.countryKey));
  const yearsByCountry = new Map<string, Set<number>>();
  for (const v of started) {
    for (const key of countriesOf(v).keys()) {
      if (visited.has(key)) yearsByCountry.set(key, (yearsByCountry.get(key) ?? new Set()).add(yearOf(v)));
    }
  }
  const all = new Set(buildStamps(facts, today).map((s) => s.countryKey));
  const seen = yearsByCountry.size;
  const marked = Math.min(all.size - seen, R.maxMarked);
  const present = (xs: (string | null | undefined)[]) => new Set(xs.filter((x) => x != null)).size;
  const continents = present([...all].map((k) => countryByKey(k)?.continent));
  const regions = present([...all].map(regionOf));
  const withPhotos = started.filter((v) => v.photos.length > 0);
  const vacations = cappedSum(tally(withPhotos.map(yearOf)).values(), R.maxVacationsPerYear);
  const back = cappedSum([...yearsByCountry.values()].map((y) => y.size - 1), R.maxComeBacks);
  const groups = started.filter((v) => v.peopleCount >= R.groupSize).length;
  // A photo is asked for here: an empty vacation with an invented date is no decade.
  const decades = Math.max(0, new Set(withPhotos.map((v) => Math.floor(yearOf(v) / 10))).size - 1);
  const milestones = R.milestones.filter(([n]) => seen >= n);
  return [
    { rule: "country_seen", label: "Countries on vacation", detail: plural(seen, "country", "countries"), xp: seen * R.countrySeen },
    { rule: "country_marked", label: "Countries marked by hand", detail: `${plural(marked, "country", "countries")}, at most ${R.maxMarked}`, xp: marked * R.countryMarked },
    { rule: "continent", label: "Continents", detail: plural(continents, "continent"), xp: continents * R.continent },
    { rule: "region", label: "Parts of the world", detail: plural(regions, "region"), xp: regions * R.region },
    { rule: "vacation", label: "Vacations with photos", detail: `${plural(vacations, "vacation")}, at most ${R.maxVacationsPerYear} a year`, xp: vacations * R.vacation },
    { rule: "come_back", label: "Back in a country in a later year", detail: `${plural(back, "time")}, at most ${R.maxComeBacks} per country`, xp: back * R.comeBack },
    { rule: "group", label: "Vacations with three or more people", detail: plural(groups, "vacation"), xp: groups * R.groupVacation },
    { rule: "decade", label: "Travel decades after the first", detail: plural(decades, "decade"), xp: decades * R.decade },
    {
      rule: "milestone",
      label: "Country milestones",
      detail: milestones.length > 0 ? `Reached ${milestones.map(([n]) => n).join(", ")} countries` : `The first at ${R.milestones[0][0]} countries`,
      xp: milestones.reduce((sum, [, xp]) => sum + xp, 0),
    },
  ];
}

function memoryLines(login: NonNullable<PersonFacts["login"]>, today: string): Line[] {
  const trips = login.touched.filter((v) => hasStarted(v, today));
  const mine = (id: string | null) => id !== null && login.userIds.includes(id);
  const notesPerTrip = tally(login.notes.map((n) => n.tripId));
  let photos = 0;
  let notes = 0;
  for (const v of trips) {
    const own = v.photos.filter((p) => mine(p.uploaderId));
    photos += Math.min(own.length, R.maxPhotosPerVacation);
    notes += Math.min((notesPerTrip.get(v.id) ?? 0) + own.filter((p) => p.hasCaption).length, R.maxNotesPerVacation);
  }
  const complete = trips.filter((v) => v.complete && mine(v.createdBy)).length;
  const relatives = Math.min(login.relatives.length, R.maxRelatives);
  const on = (since: number | null) => since !== null;
  return [
    { rule: "photo", label: "Photos added", detail: `${plural(photos, "photo")}, at most ${R.maxPhotosPerVacation} per vacation`, xp: photos * R.photo },
    { rule: "note", label: "Notes and captions", detail: `${plural(notes, "note")}, at most ${R.maxNotesPerVacation} per vacation`, xp: notes * R.note },
    { rule: "complete", label: "Complete vacations", detail: `${plural(complete, "vacation")} with a chosen cover, end date, place and description`, xp: complete * R.completeVacation },
    { rule: "notifications_on", label: "Notifications", detail: "While they are on", xp: on(login.pushSince) ? R.notificationsOn : 0 },
    { rule: "passkey", label: "A passkey", detail: "While you have one", xp: on(login.passkeySince) ? R.passkey : 0 },
    { rule: "relative", label: "Invited relatives", detail: `${relatives} signed in, at most ${R.maxRelatives}`, xp: relatives * R.relative },
  ];
}

// Weeks in which a run of four active weeks was completed.
function streakWeeks(events: readonly XpEventFact[]): string[] {
  const weeks = [...new Set(events.map((e) => weekOf(e.day)))].sort();
  const out: string[] = [];
  let run = 0;
  weeks.forEach((week, i) => {
    run = i > 0 && nextWeek(weeks[i - 1]) === week ? run + 1 : 1;
    if (run % R.streakWeeks === 0) out.push(week);
  });
  return out;
}

type Repeating = "slideshow" | "streak" | "notification_open" | "on_this_day" | "app_open";

// XP per repeating rule after the weekly cap.
export function repeatingXp(events: readonly XpEventFact[]): Record<Repeating, number> {
  const total: Record<Repeating, number> = { slideshow: 0, streak: 0, notification_open: 0, on_this_day: 0, app_open: 0 };
  const days = (kind: XpEventKind) => events.filter((e) => e.kind === kind).map((e) => e.day);
  const once = (values: string[]) => [...new Set(values)];
  const earned: [Repeating, string, number][] = [
    ...once(days("slideshow_finished").map(weekOf)).map((w): [Repeating, string, number] => ["slideshow", w, R.slideshow]),
    ...streakWeeks(events).map((w): [Repeating, string, number] => ["streak", w, R.streak]),
    ...[...tally(days("notification_open"))].map(([d, n]): [Repeating, string, number] => [
      "notification_open",
      weekOf(d),
      Math.min(n, NOTIFICATIONS_PER_DAY) * R.notificationOpen,
    ]),
    ...once(days("on_this_day")).map((d): [Repeating, string, number] => ["on_this_day", weekOf(d), R.onThisDay]),
    ...once(days("app_open")).map((d): [Repeating, string, number] => ["app_open", weekOf(d), R.appOpen]),
  ];
  const used = new Map<string, number>();
  for (const [rule, week, xp] of earned) {
    const before = used.get(week) ?? 0;
    const given = Math.min(xp, R.weeklyCap - before);
    used.set(week, before + given);
    total[rule] += given;
  }
  return total;
}

function activityLines(facts: PersonFacts, now: number): Line[] {
  const events = facts.login?.events ?? [];
  const kinds = tally(events.map((e) => e.kind));
  const repeating = repeatingXp(events);
  const views = kinds.get("vacation_view") ?? 0;
  const found = DISCOVERIES.filter((k) => kinds.has(k)).length;
  const challenges = finishedChallenges(facts, now);
  const week = `up to ${R.weeklyCap} XP a week together with the other regular ones`;
  return [
    { rule: "notification_open", label: "Notifications opened", detail: `${R.notificationOpen} XP each, ${NOTIFICATIONS_PER_DAY} a day, ${week}`, xp: repeating.notification_open },
    { rule: "app_open", label: "Days in the app", detail: `${R.appOpen} XP a day, ${week}`, xp: repeating.app_open },
    { rule: "on_this_day", label: "On this day", detail: `${R.onThisDay} XP for opening a vacation on its date, ${week}`, xp: repeating.on_this_day },
    { rule: "slideshow", label: "Slideshows watched to the end", detail: `${R.slideshow} XP once a week, ${week}`, xp: repeating.slideshow },
    { rule: "streak", label: `Active ${R.streakWeeks} weeks in a row`, detail: `${R.streak} XP each time, ${week}`, xp: repeating.streak },
    { rule: "vacation_view", label: "Vacations seen for the first time", detail: `${plural(views, "vacation")} someone else added`, xp: views * R.firstView },
    { rule: "discovery", label: "Discoveries", detail: `${found} of ${DISCOVERIES.length} things tried`, xp: found * R.discovery },
    { rule: "challenge", label: "Monthly challenges", detail: `${challenges} finished`, xp: challenges * CHALLENGE_XP },
  ];
}

// Lines worth 0 are kept: they show what is still possible.
export function xpLines(facts: PersonFacts, now: number, regionOf: RegionOf): XpLine[] {
  const today = dayOf(now);
  return [
    ...inGroup("travel", travelLines(facts, today, regionOf)),
    ...(facts.login
      ? [...inGroup("memories", memoryLines(facts.login, today)), ...inGroup("activity", activityLines(facts, now))]
      : []),
  ];
}

export const totalXp = (lines: readonly XpLine[]): number => lines.reduce((sum, l) => sum + l.xp, 0);
