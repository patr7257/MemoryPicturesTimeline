import { describe, expect, it } from "vitest";

import type { Viewer } from "./access-policy";
import { MAX_FAMILY_PEOPLE, PLANS, PLANS_VERIFIED } from "./plans";
import {
  INCLUDED_FEATURES,
  PAGE_TEXT,
  PAYER_LINE,
  PRICING_FAQ,
  PRICING_INTRO,
  familySizeLine,
  monthlyLabel,
  pricingVisible,
  storageLabel,
  yearlyLabel,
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
    ...INCLUDED_FEATURES,
    familySizeLine(),
    PRICING_INTRO,
    PAYER_LINE,
    ...Object.values(PAGE_TEXT),
  ];
  const EM = String.fromCharCode(8212);
  const EN = String.fromCharCode(8211);

  it("has three FAQ entries", () => {
    expect(PRICING_FAQ).toHaveLength(3);
  });

  it("contains no em dash or en dash", () => {
    for (const t of all) {
      expect(t.includes(EM)).toBe(false);
      expect(t.includes(EN)).toBe(false);
    }
  });

  it("promises nothing about features either way", () => {
    for (const t of all) {
      for (const w of ["whole app", "projector", "on this day", "3d", "wishlist", "everything"]) {
        expect(t.toLowerCase().includes(w)).toBe(false);
      }
    }
  });

  it("builds the family size from the constant", () => {
    expect(familySizeLine()).toContain(String(MAX_FAMILY_PEOPLE));
  });

  it("formats storage without a trailing .0 and says no limit for null", () => {
    expect(storageLabel(PLANS.free)).toBe("2 GB");
    expect(storageLabel(PLANS.max)).toBe("500 GB");
    expect(storageLabel(PLANS.founder)).toBe("No limit");
  });

  it("shows a monthly price and a yearly one only when set", () => {
    expect(monthlyLabel(PLANS.free)).toBe("0 kr a month");
    expect(monthlyLabel(PLANS.plus)).toBe("19 kr a month");
    expect(yearlyLabel(PLANS.plus)).toBeNull();
    expect(yearlyLabel({ ...PLANS.plus, yearlyDkk: 190 })).toBe("190 kr a year");
  });
});

describe("PLANS_VERIFIED", () => {
  it("stays false until the pricing issue is closed by hand", () => {
    expect(PLANS_VERIFIED).toBe(false);
  });
});
