import { describe, expect, it } from "vitest";

import type { FamilyLimit } from "./action-result";
import { FEATURE_IDS, FEATURES } from "./features";
import { PERSON_PLANS, PLANS, type PlanId } from "./plans";
import { familyOffer, lockedOffers, type LimitedFamily, type UpgradeOffer } from "./upgrade";

// App Store guideline 3.1.3(f).
const SELLS = /\d kr\b|subscription|[Uu]pgrade|[Bb]uy|[Pp]ay\b|[Pp]rice|Opens soon|Choose/;
const GB = 1024 ** 3;

describe("lockedOffers", () => {
  it("names the feature, its plan, theirs, and two or three more things", () => {
    const offer = lockedOffers({ planId: "basic" }, false).countries!;
    expect(offer).toMatchObject({ title: "Countries", plan: "Explorer" });
    expect(offer.text).toContain("part of Explorer, and you have Basic");
    expect(offer.list).toHaveLength(3);
    expect(offer.list).not.toContain(FEATURES.countries.line);
    expect(offer.sale!.price).toMatchObject({ monthly: { amount: "19 kr" }, yearly: { amount: "190 kr" } });
    expect(offer.sale!.checkout).toBeNull();
  });

  it("holds exactly what the plan does not", () => {
    expect(Object.keys(lockedOffers({ planId: "basic" }, false))).toEqual(FEATURE_IDS);
    expect(Object.keys(lockedOffers({ planId: "explorer" }, false))).toEqual(FEATURE_IDS.filter((f) => FEATURES[f].plan === "globetrotter"));
    expect(lockedOffers({ planId: "globetrotter" }, false)).toEqual({});
  });

  it("sells nothing in the iPhone app", () => {
    for (const { id: planId } of PERSON_PLANS) {
      expect(JSON.stringify(lockedOffers({ planId }, true))).not.toMatch(SELLS);
    }
  });
});

const family = (plan: PlanId, over: { people?: number; vacations?: number; bytes?: number; isAdmin?: boolean; admins?: string[] } = {}): LimitedFamily => ({
  name: "The Holm family",
  plan,
  limits: {
    people: { used: over.people ?? PLANS[plan].maxPeople, max: PLANS[plan].maxPeople },
    vacations: { used: over.vacations ?? PLANS[plan].maxVacations, max: PLANS[plan].maxVacations },
  },
  storage: { usedBytes: over.bytes ?? PLANS[plan].storageBytes!, limitBytes: PLANS[plan].storageBytes, fraction: 1, overLimit: false, full: true },
  isAdmin: over.isAdmin ?? true,
  admins: over.admins ?? ["Alex", "Bo"],
});
const KINDS: FamilyLimit["kind"][] = ["people", "vacations", "photos", "storage", "plan"];
const next = (o: UpgradeOffer) => [o.plan, o.sale !== null];

describe("familyOffer", () => {
  it("names the limit that was hit, and the next plan that lifts it", () => {
    const people = familyOffer("people", family("free"), false);
    expect(people.title).toBe("The family is full");
    expect(people.text).toBe("Free holds 2 family members, and The Holm family has 2.");
    expect(people.list).toEqual(["5 family members", "50 vacations", "20 GB of photos"]);
    for (const kind of KINDS) {
      expect(next(familyOffer(kind, family("free"), false)), kind).toEqual(["Plus", true]);
      if (kind !== "photos") expect(next(familyOffer(kind, family("plus"), false)), kind).toEqual(["Max", true]);
    }
  });

  it("skips a plan that would be full too", () => {
    expect(next(familyOffer("people", family("free", { people: 7 }), false))).toEqual(["Max", true]);
    expect(next(familyOffer("vacations", family("free", { vacations: 50 }), false))).toEqual(["Max", true]);
  });

  it("sells nothing at the top, also to a founder family", () => {
    for (const plan of ["max", "founder"] as const) {
      for (const kind of KINDS) {
        const offer = familyOffer(kind, family(plan), false);
        expect(next(offer), `${plan} ${kind}`).toEqual([null, false]);
        expect(offer.note).toContain("the most there is");
      }
    }
  });

  it("does not call a family full that is not", () => {
    expect(familyOffer("people", family("plus", { people: 4 }), false).title).toBe("More room for the family");
    expect(familyOffer("vacations", family("plus", { vacations: 40 }), false).title).toBe("More room for the family");
    expect(familyOffer("storage", family("plus", { bytes: 17 * GB }), false).title).toBe("More room for the family");
    expect(familyOffer("storage", family("plus", { bytes: 20 * GB - 1024 }), false).title).toBe("The photo storage is full");
  });

  it("tells a member who can upgrade, and sells them nothing", () => {
    const offer = familyOffer("people", family("free", { isAdmin: false }), false);
    expect(next(offer)).toEqual(["Plus", false]);
    expect(offer.note).toContain("Ask Alex or Bo to upgrade the family.");
  });

  it("tells someone outside the family nothing about it", () => {
    for (const inApp of [true, false]) expect(JSON.stringify(familyOffer("photos", null, inApp))).not.toMatch(/Holm|Alex|Free|Plus|\d/);
  });

  it("sells nothing in the iPhone app, to nobody and at no size", () => {
    for (const plan of Object.keys(PLANS) as PlanId[]) {
      for (const kind of KINDS) {
        for (const isAdmin of [true, false]) {
          const offer = familyOffer(kind, family(plan, { isAdmin }), true);
          expect(JSON.stringify({ ...offer, sale: undefined }), `${plan} ${kind}`).not.toMatch(SELLS);
          expect(next(offer)).toEqual([null, false]);
        }
      }
    }
  });
});
