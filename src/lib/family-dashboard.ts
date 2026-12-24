// What the top of a family's page shows: how full the plan is, a few figures, and
// who may do something about it. Pure: the numbers come from
// family-dashboard-queries.ts and every limit from plans.ts.
import type { StorageInfo } from "./family-storage";
import { formatBytes, planOf, PLANS_FOR_SALE } from "./plans";
import { bytesOf, usageOf, type UsageLevel } from "./usage-bar";

export type FamilyFigures = {
  // Every vacation the plan counts, also those this viewer may not open.
  vacations: number;
  // The rest is about the vacations this viewer may open, of which there are:
  seen: number;
  photos: number;
  // Calendar days on a vacation, up to today. Two at the same time count once.
  days: number;
  years: number;
  firstYear: number | null;
  lastYear: number | null;
  // Visited by at least one, and by more than one, of the family.
  countries: number;
  sharedCountries: number;
};

export type LimitKind = "storage" | "people" | "vacations";

export type LimitCard = {
  kind: LimitKind;
  label: string;
  // "7 of 10"
  text: string;
  // Null where the plan has no limit: then there is no bar.
  bar: { percent: number; percentText: string; level: UsageLevel; any: boolean } | null;
  // What running out means, from 80%. Otherwise what there is to know, if anything.
  note: string | null;
  upgrade: boolean;
};

export type FigureCard = { label: string; value: string; note: string };

export type FamilyDashboard = {
  plan: string;
  storage: LimitCard | null;
  limits: LimitCard[];
  figures: FigureCard[];
  // Why the figures and the number of vacations may not add up for this viewer.
  hidden: string | null;
  // The calm way to the subscriptions. An "Upgrade" on a card takes its place.
  seeAll: boolean;
  // For those who cannot change anything here.
  managedBy: string | null;
};

const NOTES: Record<LimitKind, { near: string; full: string }> = {
  storage: {
    near: "Almost full. When it is full no more photos can be added, and nothing is lost.",
    full: "Storage is full. Nothing is lost, but no more photos can be added.",
  },
  people: {
    near: "Almost full. When it is full nobody else can be added, and nobody is removed.",
    full: "The family is full. Nobody is removed, but nobody else can be added.",
  },
  vacations: {
    near: "Almost all used. After that no more vacations can be added, and nothing is lost.",
    full: "All used. Nothing is lost, but no more vacations can be added.",
  },
};

const nf = new Intl.NumberFormat("en-GB");
const names = new Intl.ListFormat("en-GB", { type: "conjunction" });

export function familyDashboard(input: {
  planId: string | null;
  storage: StorageInfo | undefined;
  people: number;
  figures: FamilyFigures;
  // Whether the viewer manages the family.
  isAdmin: boolean;
  // Those who do, as far as this viewer may see them.
  admins: readonly string[];
  // False in the iPhone app: nothing there leads to a subscription.
  showPlans: boolean;
}): FamilyDashboard {
  const { storage, people, figures: f, isAdmin, admins, showPlans } = input;
  const plan = planOf(input.planId);
  const manages = isAdmin && showPlans;
  // Nothing to upgrade to from the largest plan, nor from one that was never for sale.
  const canUpgrade = manages && plan.forSale && plan.id !== PLANS_FOR_SALE[PLANS_FOR_SALE.length - 1].id;

  function limit(kind: LimitKind, label: string, used: number, max: number, text: string, note: string | null = null): LimitCard {
    const { percent, label: percentText, level } = usageOf(used, max);
    return {
      kind,
      label,
      text,
      bar: { percent, percentText, level, any: used > 0 },
      note: level === "ok" ? note : NOTES[kind][level],
      upgrade: canUpgrade && level !== "ok",
    };
  }
  const counted = (used: number, max: number) => `${nf.format(used)} of ${nf.format(max)}`;

  const room: LimitCard | null =
    storage === undefined
      ? null
      : storage.limitBytes === null
        ? { kind: "storage", label: "Photo storage", text: `${formatBytes(storage.usedBytes)}, no limit`, bar: null, note: null, upgrade: false }
        : limit("storage", "Photo storage", storage.usedBytes, storage.limitBytes, bytesOf(storage.usedBytes, storage.limitBytes));
  const limits = [
    limit("people", "Family members", people, plan.maxPeople, counted(people, plan.maxPeople)),
    limit(
      "vacations",
      "Vacations",
      f.vacations,
      plan.maxVacations,
      counted(f.vacations, plan.maxVacations),
      plan.maxPhotosPerVacation === null ? null : `Up to ${plan.maxPhotosPerVacation} photos in each.`,
    ),
  ];

  return {
    plan: plan.name,
    storage: room,
    limits,
    figures: figureCards(f),
    hidden:
      f.seen >= f.vacations
        ? null
        : f.seen === 0
          ? "None of the family's vacations are shared with you yet, so their photos, days and years are not counted here."
          : `Photos, days and years count the ${f.seen === 1 ? "one vacation" : `${nf.format(f.seen)} vacations`} you can open.`,
    seeAll: manages && ![room, ...limits].some((c) => c?.upgrade),
    managedBy: isAdmin ? null : `Managed by ${admins.length > 0 ? names.format(admins) : "the people who run Vacation Timeline"}.`,
  };
}

function figureCards(f: FamilyFigures): FigureCard[] {
  const perVacation = f.seen > 0 ? Math.round(f.photos / f.seen) : 0;
  return [
    {
      label: "Photos",
      value: nf.format(f.photos),
      note: f.photos === 0 ? "None yet" : perVacation > 1 ? `About ${nf.format(perVacation)} per vacation` : "In your vacations",
    },
    {
      label: "Countries",
      value: nf.format(f.countries),
      note: f.countries === 0 ? "None yet" : f.sharedCountries > 0 ? `${nf.format(f.sharedCountries)} seen by several` : "Visited between you",
    },
    { label: "Days away", value: nf.format(f.days), note: f.days === 0 ? "None yet" : "On vacation so far" },
    {
      label: "Years",
      value: nf.format(f.years),
      note: f.firstYear === null || f.lastYear === null ? "None yet" : f.firstYear === f.lastYear ? `In ${f.firstYear}` : `${f.firstYear} to ${f.lastYear}`,
    },
  ];
}
