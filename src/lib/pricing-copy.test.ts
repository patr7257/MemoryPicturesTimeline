import { describe, expect, it } from "vitest";

import type { Viewer } from "./access-policy";
import { PERSON_PLANS, PLANS, PLANS_FOR_SALE, PLANS_VERIFIED } from "./plans";
import {
  FAMILY_PLAN_LINES,
  PAGE_TEXT,
  PERSON_PLAN_COPY,
  PRICING_FAQ,
  planCounts,
  priceView,
  pricingVisible,
} from "./pricing-copy";

const viewer = (role: Viewer["role"]): Viewer => ({
  userId: "u1",
  email: "a@example.com",
  name: "A",
  role,
  personId: null,
  familyIds: [],
});

describe("pricingVisible", () => {
  it("is hidden when not verified and nobody is signed in", () => {
    expect(pricingVisible(false, null)).toBe(false);
  });

  it("is hidden from a member when not verified", () => {
    expect(pricingVisible(false, viewer("member"))).toBe(false);
  });

  it("is shown to a super admin when not verified", () => {
    expect(pricingVisible(false, viewer("super_admin"))).toBe(true);
  });

  it("is public when verified", () => {
    expect(pricingVisible(true, null)).toBe(true);
  });
});

describe("copy", () => {
  const all = [
    ...PRICING_FAQ.flatMap((f) => [f.q, f.a]),
    ...Object.values(FAMILY_PLAN_LINES),
    ...Object.values(PERSON_PLAN_COPY).flatMap((p) => [p.line, p.includes ?? "", ...p.features]),
    ...PLANS_FOR_SALE.flatMap(planCounts),
    ...Object.values(PAGE_TEXT),
  ];
  const EM = String.fromCharCode(8212);
  const EN = String.fromCharCode(8211);

  it("contains no em dash or en dash", () => {
    for (const t of all) {
      expect(t.includes(EM)).toBe(false);
      expect(t.includes(EN)).toBe(false);
    }
  });

  // There are no customers yet, so a popularity claim would be untrue.
  it("never claims that a plan is the most picked", () => {
    for (const t of all) expect(t.toLowerCase()).not.toMatch(/most (picked|popular|chosen)|best.?seller/);
  });

  it("says that the app is not a backup", () => {
    expect(PAGE_TEXT.backupText).toContain("not a backup");
  });

  it("promises no unlimited room, and types no number of people or vacations", () => {
    for (const t of [...PRICING_FAQ.flatMap((f) => [f.q, f.a]), ...Object.values(FAMILY_PLAN_LINES), ...Object.values(PAGE_TEXT)]) {
      expect(t).not.toMatch(/as many (vacations|people)|however many|unlimited|\d+ (people|vacations|family)/i);
    }
  });

  it("describes every personal plan with three stamps", () => {
    for (const p of PERSON_PLANS) expect(PERSON_PLAN_COPY[p.id].stamps).toHaveLength(3);
  });
});

describe("planCounts", () => {
  it("lists people, vacations, then photos, on every card", () => {
    expect(planCounts(PLANS.free)).toEqual(["2 family members", "5 vacations", "5 photos per vacation"]);
    expect(planCounts(PLANS.plus)).toEqual(["5 family members", "50 vacations", "20 GB of photos"]);
    expect(planCounts(PLANS.max)).toEqual(["10 family members", "250 vacations", "80 GB of photos"]);
    expect(planCounts(PLANS.founder)).toEqual(planCounts(PLANS.max));
  });
});

describe("priceView", () => {
  it("shows the monthly price", () => {
    expect(priceView(PLANS.plus, "monthly")).toEqual({ amount: "29 kr", per: "a month", note: null });
  });

  it("shows the yearly price and what it saves", () => {
    expect(priceView(PLANS.plus, "yearly")).toEqual({ amount: "290 kr", per: "a year", note: "58 kr less than paying monthly" });
  });

  it("falls back to monthly without a yearly price, and claims no saving where there is none", () => {
    expect(priceView({ monthlyDkk: 29, yearlyDkk: null }, "yearly").per).toBe("a month");
    expect(priceView({ monthlyDkk: 10, yearlyDkk: 120 }, "yearly").note).toBeNull();
  });

  it("reads the same in both periods when free, and is not for sale without a price", () => {
    expect(priceView(PLANS.free, "yearly")).toEqual(priceView(PLANS.free, "monthly"));
    expect(priceView(PLANS.founder, "monthly").amount).toBe("Not for sale");
  });
});

describe("PLANS_VERIFIED", () => {
  it("is true: the tiers and prices are approved", () => {
    expect(PLANS_VERIFIED).toBe(true);
  });
});
