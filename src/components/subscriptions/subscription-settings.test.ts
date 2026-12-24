import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const shell = vi.hoisted(() => ({ inApp: false }));
// The path alias is not set up in the tests.
vi.mock("@/lib/utils", () => vi.importActual("../../lib/utils"));
vi.mock("@/lib/plans", () => vi.importActual("../../lib/plans"));
vi.mock("@/lib/pricing-copy", () => vi.importActual("../../lib/pricing-copy"));
vi.mock("@/lib/scrapbook", () => vi.importActual("../../lib/scrapbook"));
vi.mock("@/lib/format-bytes", () => vi.importActual("../../lib/format-bytes"));
vi.mock("@/lib/usage-bar", () => vi.importActual("../../lib/usage-bar"));
vi.mock("@/components/settings/parts", () => vi.importActual("../settings/parts"));
vi.mock("@/components/family/FamilyStorage", () => vi.importActual("../family/FamilyStorage"));
vi.mock("@/components/demo/AccountNeededSheet", () => ({ useInAppShell: () => shell.inApp }));

import { PERSON_PLANS, PLANS_FOR_SALE } from "../../lib/plans";
import { SubscriptionSettings, type FamilySubscription } from "./SubscriptionSettings";

const family: FamilySubscription = {
  name: "The Holm family",
  plan: "plus",
  counts: undefined,
  storage: { usedBytes: 16 * 1024 ** 2, limitBytes: 50 * 1024 ** 3, fraction: 0, overLimit: false, full: false },
  isAdmin: true,
  admins: ["Alex", "Bo"],
};
const render = (showPlans: boolean, over: Partial<FamilySubscription> | null = {}) =>
  renderToStaticMarkup(
    createElement(SubscriptionSettings, { showPlans, family: over && { ...family, ...over }, severalFamilies: false }),
  );
const cardsOf = (html: string) => [...html.matchAll(/id="pick-(\w+)"/g)].map((m) => m[1]);

const PERSON = PERSON_PLANS.map((p) => p.id);
const FAMILY = PLANS_FOR_SALE.map((p) => p.id);

beforeEach(() => {
  shell.inApp = false;
});

describe("SubscriptionSettings on the web", () => {
  it("shows an admin the plans of both subscriptions, the person's first", () => {
    expect(cardsOf(render(true))).toEqual([...PERSON, ...FAMILY]);
  });

  it("shows a member their own plans, and whom to ask about the family's", () => {
    const html = render(true, { isAdmin: false });
    expect(cardsOf(html)).toEqual(PERSON);
    expect(html).toContain("Alex and Bo. Ask them");
  });

  it("marks what they have now", () => {
    const html = render(true);
    expect(html.match(/Your plan</g)).toHaveLength(1);
    expect(html.match(/Family&#x27;s plan</g)).toHaveLength(1);
  });

  it("has no live button for a paid plan", () => {
    const buttons = render(true).match(/<button[^>]*>/g) ?? [];
    // Two paid personal plans and Max: the family already has Plus.
    expect(buttons).toHaveLength(3);
    for (const b of buttons) expect(b).toContain("disabled");
  });

  it("says on every card what can be done with it", () => {
    const html = render(true, { plan: "founder" });
    expect(html.match(/Nothing to pay</g)).toHaveLength(1);
    expect(render(true, { plan: "free" })).not.toContain("Nothing to pay<");
  });

  it("offers nothing bigger to a family without a limit, and marks no card", () => {
    const html = render(true, { plan: "founder" });
    expect(html).toContain("Founder has no limit");
    expect(html).not.toContain("Family&#x27;s plan<");
  });

  it("shows how full the family's plan is, and no bar without a limit", () => {
    const GB = 1024 ** 3;
    const used = (usedBytes: number, limitBytes: number | null) =>
      render(true, { storage: { usedBytes, limitBytes, fraction: null, overLimit: false, full: false } });
    expect(used(12 * GB, 50 * GB)).toContain("12 of 50 GB, 24%");
    expect(used(12 * GB, 50 * GB)).not.toMatch(/Almost full|Storage is full/);
    expect(used(40 * GB, 50 * GB)).toContain("Almost full");
    expect(used(50 * GB, 50 * GB)).toContain("Storage is full");
    expect(used(12 * GB, null)).toContain("12 GB used, no limit");
    expect(used(12 * GB, null)).not.toContain("progressbar");
  });

  it("counts vacations on a plan that does", () => {
    const html = render(true, { plan: "free", counts: { used: 3, max: 10, photosPerVacation: 5 } });
    expect(html).toContain("3 of 10 vacations, 30%");
    expect(html).toContain("Up to 5 photos in each");
  });

  it("works without a family", () => {
    expect(cardsOf(render(true, null))).toEqual(PERSON);
  });
});

describe("SubscriptionSettings in the iPhone app", () => {
  // App Store guideline 3.1.3(f).
  const expectNothingForSale = (html: string) => {
    expect(cardsOf(html)).toEqual([]);
    expect(html).not.toMatch(/\d kr\b|<button|\/subscriptions|[Pp]aid|[Pp]ay\b|bought|Opens soon|Recommended/);
    expect(html).toContain("Everything is open");
    expect(html).toContain("The Holm family");
  };

  it("shows no price, no plan to buy and no link when the server knows the app", () => {
    for (const plan of ["free", "plus", "founder"]) expectNothingForSale(render(false, { plan }));
  });

  it("shows none either when only the browser side knows it", () => {
    shell.inApp = true;
    expectNothingForSale(render(true));
  });
});
