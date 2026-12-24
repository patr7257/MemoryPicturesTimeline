import { describe, expect, it } from "vitest";

import { effectivePersonAccess } from "./person-access";
import { PERSON_PLANS } from "./plans";

const biggest = PERSON_PLANS[PERSON_PLANS.length - 1].id;

describe("effectivePersonAccess", () => {
  it("gives everyone in a founder family the biggest personal plan", () => {
    expect(effectivePersonAccess(["founder"])).toEqual({ planId: biggest, reason: "founder-family", billing: "yearly" });
  });

  it("needs only one founder family among several", () => {
    expect(effectivePersonAccess(["free", "founder", "plus"]).reason).toBe("founder-family");
  });

  it("is open to everyone else too while nothing is sold, for another reason", () => {
    for (const plans of [[], ["free"], ["max"], ["nonsense"]]) {
      expect(effectivePersonAccess(plans)).toEqual({ planId: biggest, reason: "not-sold-yet", billing: null });
    }
  });
});
