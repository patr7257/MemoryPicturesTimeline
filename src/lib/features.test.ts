import { describe, expect, it } from "vitest";

import { FEATURE_IDS, FEATURES, featureRefusal, mayUseFeature, type FeatureId } from "./features";
import { effectivePersonAccess } from "./person-access";
import { PERSON_PLANS, PERSON_PLANS_ENFORCED, PLANS, type PersonPlanId } from "./plans";
import { PERSON_PLAN_COPY } from "./pricing-copy";

const open = (planId: PersonPlanId) => FEATURE_IDS.filter((f) => mayUseFeature({ planId }, f));
const EXPLORER: FeatureId[] = ["countries", "country_details", "wishlist", "on_this_day"];

describe("the features", () => {
  it("are open on exactly these plans", () => {
    expect(open("basic")).toEqual([]);
    expect(open("explorer")).toEqual(EXPLORER);
    expect(open("globetrotter")).toEqual(FEATURE_IDS);
  });

  it("are the lines on the plan cards, one each and none forgotten", () => {
    for (const plan of PERSON_PLANS.filter((p) => p.id !== "basic")) {
      const lines = FEATURE_IDS.filter((f) => FEATURES[f].plan === plan.id).map((f) => FEATURES[f].line);
      expect([...lines].sort(), plan.id).toEqual([...PERSON_PLAN_COPY[plan.id].features].sort());
    }
  });

  it("are refused without a price or a way to buy", () => {
    for (const f of FEATURE_IDS) expect(featureRefusal(f)).not.toMatch(/\bkr\b|buy|pay|upgrade|subscri|\d+ /i);
  });
});

describe("effectivePersonAccess and the switch", () => {
  const every = (access: { planId: PersonPlanId }) => FEATURE_IDS.every((f) => mayUseFeature(access, f));

  it("is off, and then everything is open to everyone, whatever they bought", () => {
    expect(PERSON_PLANS_ENFORCED).toBe(false);
    for (const plans of [[], ...Object.keys(PLANS).map((p) => [p])]) {
      expect(every(effectivePersonAccess(plans)), plans.join()).toBe(true);
      expect(every(effectivePersonAccess(plans, { bought: { planId: "explorer", billing: "monthly" } }))).toBe(true);
    }
  });

  it("keeps founder families at the top, on or off, also with a smaller plan of their own", () => {
    for (const enforced of [true, false]) {
      const access = effectivePersonAccess(["free", "founder"], { enforced, bought: { planId: "explorer", billing: "monthly" } });
      expect(access).toEqual({ planId: "globetrotter", reason: "founder-family", billing: "yearly" });
    }
  });

  it("gives what was bought when on, and Basic without; the family's plan plays no part", () => {
    for (const plans of [[], ["free"], ["plus"], ["max"]]) {
      expect(effectivePersonAccess(plans, { enforced: true })).toEqual({ planId: "basic", reason: "own-plan", billing: null });
      expect(effectivePersonAccess(plans, { enforced: true, bought: { planId: "explorer", billing: "monthly" } })).toEqual({
        planId: "explorer",
        reason: "own-plan",
        billing: "monthly",
      });
    }
  });

  it("shows a developer the plan they ask for, also in a founder family", () => {
    expect(effectivePersonAccess(["founder"], { preview: "basic" }).planId).toBe("basic");
  });
});
