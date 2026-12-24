import { describe, expect, it } from "vitest";

import type { Viewer } from "./access-policy";
import { MAX_FAMILY_PEOPLE, PERSON_PLANS, PLANS, PLANS_VERIFIED } from "./plans";
import {
  FAMILY_PLAN_LINES,
  PAGE_TEXT,
  PERSON_PLAN_COPY,
  PRICING_FAQ,
  familySizeLine,
  priceView,
  pricingVisible,
  roomLabel,
  roomNote,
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
    familySizeLine(),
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

  it("builds the family size from the constant", () => {
    expect(familySizeLine()).toContain(String(MAX_FAMILY_PEOPLE));
  });

  it("describes every personal plan with three stamps", () => {
    for (const p of PERSON_PLANS) expect(PERSON_PLAN_COPY[p.id].stamps).toHaveLength(3);
  });
});

describe("roomLabel and roomNote", () => {
  it("counts vacations and photos on the free plan", () => {
    expect(roomLabel(PLANS.free)).toBe("10 vacations");
    expect(roomNote(PLANS.free)).toBe("with 5 photos in each");
  });

  it("shows storage on a paid plan, and that of max on founder", () => {
    expect(roomLabel(PLANS.plus)).toBe("20 GB");
    expect(roomLabel(PLANS.founder)).toBe(roomLabel(PLANS.max));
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
