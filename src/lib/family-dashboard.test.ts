import { describe, expect, it } from "vitest";

import { familyDashboard, type FamilyFigures } from "./family-dashboard";
import type { StorageInfo } from "./family-storage";
import { planOf, PLANS, type PlanId } from "./plans";

const storage = (planId: PlanId, share: number): StorageInfo => {
  const limitBytes = planOf(planId).storageBytes!;
  return { usedBytes: limitBytes * share, limitBytes, fraction: share, overLimit: share > 1, full: share >= 1 };
};
const FIGURES: FamilyFigures = {
  vacations: 3,
  seen: 3,
  photos: 1240,
  days: 31,
  years: 3,
  firstYear: 2019,
  lastYear: 2026,
  countries: 12,
  sharedCountries: 9,
};

function board(planId: PlanId, over: { share?: number; people?: number; figures?: Partial<FamilyFigures>; isAdmin?: boolean; admins?: string[]; showPlans?: boolean } = {}) {
  return familyDashboard({
    planId,
    storage: storage(planId, over.share ?? 0.1),
    people: over.people ?? 1,
    figures: { ...FIGURES, ...over.figures },
    isAdmin: over.isAdmin ?? true,
    admins: over.admins ?? ["Alex"],
    showPlans: over.showPlans ?? true,
  });
}
type Board = ReturnType<typeof board>;
const cards = (b: Board) => [b.storage!, ...b.limits];
const upgrades = (b: Board) => cards(b).filter((c) => c.upgrade).map((c) => c.kind);

describe("the cards", () => {
  it("name the plan and take every limit from it", () => {
    for (const plan of Object.values(PLANS)) {
      const b = board(plan.id);
      expect(b.plan).toBe(plan.name);
      expect(b.limits.map((c) => [c.kind, c.text])).toEqual([
        ["people", `1 of ${plan.maxPeople}`],
        ["vacations", `3 of ${plan.maxVacations}`],
      ]);
    }
  });

  it("have the same four figures for every family, also a new one", () => {
    expect(board("plus").figures).toEqual([
      { label: "Photos", value: "1,240", note: "About 413 per vacation" },
      { label: "Countries", value: "12", note: "9 seen by several" },
      { label: "Days away", value: "31", note: "On vacation so far" },
      { label: "Years", value: "3", note: "2019 to 2026" },
    ]);
    const empty = board("free", {
      figures: { vacations: 0, seen: 0, photos: 0, days: 0, years: 0, firstYear: null, lastYear: null, countries: 0, sharedCountries: 0 },
    });
    expect(empty.figures.map((f) => [f.value, f.note])).toEqual(Array(4).fill(["0", "None yet"]));
    expect(empty.hidden).toBeNull();
  });
});

describe("the warnings", () => {
  const max = PLANS.plus.maxVacations;
  const vacations = (n: number) => board("plus", { figures: { vacations: n, seen: n } }).limits[1];

  it("start at 80% and say at the limit that nothing is lost", () => {
    expect(vacations(max * 0.8 - 1)).toMatchObject({ bar: { level: "ok" }, note: null, upgrade: false });
    expect(vacations(max * 0.8)).toMatchObject({ bar: { level: "near" }, upgrade: true });
    expect(vacations(max)).toMatchObject({
      bar: { level: "full", percent: 100 },
      note: "All used. Nothing is lost, but no more vacations can be added.",
    });
  });

  it("are on the very card that is running out", () => {
    expect(upgrades(board("plus", { share: 0.9 }))).toEqual(["storage"]);
    expect(upgrades(board("plus", { people: PLANS.plus.maxPeople }))).toEqual(["people"]);
  });
});

describe("the way to the subscriptions", () => {
  const full = { share: 1, people: 10, figures: { vacations: 250, seen: 250 } };

  it("is one calm link, until an Upgrade takes its place", () => {
    expect(board("plus").seeAll).toBe(true);
    expect(upgrades(board("plus"))).toEqual([]);
    expect(board("plus", { share: 0.8 }).seeAll).toBe(false);
  });

  it("has no Upgrade from the largest plan or a founder's, however full", () => {
    for (const id of ["max", "founder"] as const) {
      expect(cards(board(id, full)).map((c) => c.bar?.level)).toEqual(["full", "full", "full"]);
      expect(upgrades(board(id, full))).toEqual([]);
      expect(board(id, full).seeAll).toBe(true);
    }
  });

  it("is only for who manages the family; the others see who does", () => {
    const member = board("free", { ...full, isAdmin: false, admins: ["Alex", "Bo", "Caro"] });
    expect(upgrades(member)).toEqual([]);
    expect(member.seeAll).toBe(false);
    expect(member.managedBy).toBe("Managed by Alex, Bo and Caro.");
    expect(board("free", { isAdmin: false, admins: [] }).managedBy).toBe("Managed by the people who run Vacation Timeline.");
    expect(board("free").managedBy).toBeNull();
  });

  it("does not exist in the iPhone app, where the figures stay", () => {
    const app = board("free", { ...full, showPlans: false });
    expect(upgrades(app)).toEqual([]);
    expect(app.seeAll).toBe(false);
    expect(app.limits[0].note).toBe("The family is full. Nobody is removed, but nobody else can be added.");
  });
});

describe("vacations this viewer may not open", () => {
  it("are only in the number the plan counts, and the page says so", () => {
    const b = board("plus", { figures: { vacations: 25, seen: 4 } });
    expect(b.limits[1].text).toBe(`25 of ${PLANS.plus.maxVacations}`);
    expect(b.hidden).toBe("Photos, days and years count the 4 vacations you can open.");
    expect(board("plus", { figures: { vacations: 25, seen: 1 } }).hidden).toContain("the one vacation you can open");
    expect(board("plus", { figures: { vacations: 25, seen: 0 } }).hidden).toContain("None of the family's vacations");
  });
});
