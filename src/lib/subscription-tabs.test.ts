import { describe, expect, it } from "vitest";

import { effectivePersonAccess } from "./person-access";
import { PERSON_PLANS, PLANS_FOR_SALE } from "./plans";
import { subscriptionHrefOfHash } from "./subscription-hash";
import {
  activeFamilyPlan,
  activePersonPlan,
  parseSubscriptionTab,
  recommendAbove,
  subscriptionAddress,
} from "./subscription-tabs";

const recommended = (cards: { id: string; recommended: boolean }[]) => cards.filter((c) => c.recommended).map((c) => c.id);

describe("the tab in the address", () => {
  it("reads ?tab=, personal for anything else", () => {
    expect(parseSubscriptionTab("family")).toBe("family");
    for (const raw of [null, undefined, "", "personal", "nope"]) expect(parseSubscriptionTab(raw)).toBe("personal");
  });
  it("reads back the address it makes", () => {
    for (const tab of ["personal", "family"] as const) {
      expect(parseSubscriptionTab(new URL(subscriptionAddress(tab), "https://app.example").searchParams.get("tab"))).toBe(tab);
    }
  });
  it("still knows the old links", () => {
    expect(subscriptionHrefOfHash("#family-plan")).toBe(subscriptionAddress("family"));
    expect(subscriptionHrefOfHash("#own-plan")).toBe(subscriptionAddress("personal"));
    expect(subscriptionHrefOfHash("")).toBeNull();
    expect(subscriptionHrefOfHash("#other")).toBeNull();
  });
});

describe("the badge of the person", () => {
  it("is the biggest plan in a founder family, whichever family is open", () => {
    expect(activePersonPlan(effectivePersonAccess(["free", "founder"]))).toEqual({
      badge: "Globetrotter",
      cardId: "globetrotter",
      levelId: "globetrotter",
    });
  });
  it("claims no plan while everything is just open", () => {
    const active = activePersonPlan(effectivePersonAccess(["free"]));
    expect(active.badge).toBe("All open");
    expect(active.cardId).toBeNull();
    expect(recommended(recommendAbove(PERSON_PLANS, active))).toEqual([]);
  });
});

describe("the badge of the family", () => {
  it("is its plan, and marks that card", () => {
    expect(activeFamilyPlan({ plan: "plus" })).toEqual({ badge: "Plus", cardId: "plus", levelId: "plus" });
    expect(activeFamilyPlan({ plan: null }).badge).toBe("Free");
  });
  it("is Founder without a card, level with max", () => {
    expect(activeFamilyPlan({ plan: "founder" })).toEqual({ badge: "Founder", cardId: null, levelId: "max" });
  });
  it("says so when there is no family", () => {
    expect(activeFamilyPlan(null)).toEqual({ badge: "No family", cardId: null, levelId: null });
  });
});

describe("recommendAbove", () => {
  it("recommends only what is above the active plan", () => {
    const of = (plan: string) => recommended(recommendAbove(PLANS_FOR_SALE, activeFamilyPlan({ plan })));
    expect(of("free")).toEqual(["plus"]);
    expect(of("plus")).toEqual([]);
    expect(of("max")).toEqual([]);
    expect(of("founder")).toEqual([]);
  });
});
