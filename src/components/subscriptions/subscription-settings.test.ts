import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const shell = vi.hoisted(() => ({ inApp: false }));
const address = vi.hoisted(() => ({ tab: "personal" }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams({ tab: address.tab }),
  useRouter: () => ({ replace: () => {} }),
}));
// The path alias is not set up in the tests.
vi.mock("@/lib/utils", () => vi.importActual("../../lib/utils"));
vi.mock("@/lib/plans", () => vi.importActual("../../lib/plans"));
vi.mock("@/lib/payments", () => vi.importActual("../../lib/payments"));
vi.mock("@/lib/pricing-copy", () => vi.importActual("../../lib/pricing-copy"));
vi.mock("@/lib/scrapbook", () => vi.importActual("../../lib/scrapbook"));
vi.mock("@/lib/format-bytes", () => vi.importActual("../../lib/format-bytes"));
vi.mock("@/lib/usage-bar", () => vi.importActual("../../lib/usage-bar"));
vi.mock("@/lib/person-access", () => vi.importActual("../../lib/person-access"));
vi.mock("@/lib/subscription-tabs", () => vi.importActual("../../lib/subscription-tabs"));
vi.mock("@/lib/subscription-hash", () => vi.importActual("../../lib/subscription-hash"));
vi.mock("@/components/ui/tabs", () => vi.importActual("../ui/tabs"));
vi.mock("@/components/ui/address-tabs", () => vi.importActual("../ui/address-tabs"));
vi.mock("@/components/settings/parts", () => vi.importActual("../settings/parts"));
vi.mock("@/components/family/FamilyStorage", () => vi.importActual("../family/FamilyStorage"));
vi.mock("@/components/demo/AccountNeededSheet", () => ({ useInAppShell: () => shell.inApp }));

import type { PersonAccess } from "../../lib/person-access";
import { PERSON_PLANS, PLANS_FOR_SALE } from "../../lib/plans";
import { SubscriptionSettings, type FamilySubscription } from "./SubscriptionSettings";

const family: FamilySubscription = {
  name: "The Holm family",
  plan: "plus",
  counts: undefined,
  limits: { people: { used: 3, max: 5 }, vacations: { used: 12, max: 50 } },
  storage: { usedBytes: 16 * 1024 ** 2, limitBytes: 20 * 1024 ** 3, fraction: 0, overLimit: false, full: false },
  isAdmin: true,
  admins: ["Alex", "Bo"],
};
const open: PersonAccess = { planId: "globetrotter", reason: "not-sold-yet", billing: null };
const founder: PersonAccess = { planId: "globetrotter", reason: "founder-family", billing: "yearly" };
const render = (
  tab: "personal" | "family",
  showPlans: boolean,
  over: Partial<FamilySubscription> | null = {},
  access = open,
) => {
  address.tab = tab;
  return renderToStaticMarkup(
    createElement(SubscriptionSettings, { showPlans, access, family: over && { ...family, ...over } }),
  );
};
// The text of the two tabs themselves.
const tabsOf = (html: string) =>
  [...html.matchAll(/<button[^>]*role="tab"[^>]*>(.*?)<\/button>/g)].map((m) => m[1].replace(/<[^>]*>/g, ""));
// The markup of one card.
const card = (html: string, id: string) => html.split("<article").find((part) => part.includes(`id="pick-${id}"`)) ?? "";
const cardsOf = (html: string) => [...html.matchAll(/id="pick-(\w+)"/g)].map((m) => m[1]);

// The period the switch stands on.
const periodOf = (html: string) => html.match(/<input[^>]*checked=""[^>]*>/)?.[0].match(/value="(\w+)"/)?.[1];

const PERSON = PERSON_PLANS.map((p) => p.id);
const FAMILY = PLANS_FOR_SALE.map((p) => p.id);

beforeEach(() => {
  shell.inApp = false;
});

// What the switch says they have, per period.
const hintsOf = (html: string) =>
  [...html.matchAll(/value="(monthly|yearly)"[^>]*\/><span[^>]*>(.*?)<\/label>/g)].map((m) => m[2].replace(/<[^>]*>/g, ""));

describe("the switch between monthly and yearly", () => {
  it("names the plan they have in the period they have it in", () => {
    expect(hintsOf(render("personal", true, {}, founder))).toEqual(["Monthly", "YearlyActive: Globetrotter"]);
    expect(hintsOf(render("family", true, { plan: "founder" }, founder))).toEqual(["Monthly", "YearlyActive: Max"]);
  });

  it("names a free plan in both periods, and nothing while nothing is sold", () => {
    expect(hintsOf(render("family", true, { plan: "free" }))).toEqual(["MonthlyActive: Free", "YearlyActive: Free"]);
    expect(hintsOf(render("personal", true))).toEqual(["Monthly", "Yearly"]);
  });
});

describe("the tabs", () => {
  it("carry what is active, also the one that is not open", () => {
    for (const tab of ["personal", "family"] as const) {
      expect(tabsOf(render(tab, true, { plan: "founder" }, founder))).toEqual([
        "Personal features, active now: Globetrotter",
        "Family storage, active now: Founder",
      ]);
    }
    expect(tabsOf(render("personal", true))).toEqual(["Personal features, active now: All open", "Family storage, active now: Plus"]);
    expect(tabsOf(render("personal", true, null))[1]).toBe("Family storage, active now: No family");
  });

  it("show only their own content", () => {
    expect(cardsOf(render("personal", true))).toEqual(PERSON);
    expect(cardsOf(render("family", true))).toEqual(FAMILY);
    expect(render("personal", true)).not.toContain("Managed by");
  });
});

describe("Personal features on the web", () => {
  it("tells someone in a founder family why they have everything, and marks that card", () => {
    const html = render("personal", true, { plan: "free" }, founder);
    expect(html).toContain("because you are in a founder family");
    expect(periodOf(html)).toBe("yearly");
    expect(card(html, "globetrotter")).toMatch(/Active.*a year.*Your plan/);
    expect(card(html, "basic") + card(html, "explorer")).not.toContain("Active");
    expect(html).not.toContain("Recommended");
  });

  it("marks an own plan, also Basic", () => {
    const own = (planId: PersonAccess["planId"], billing: PersonAccess["billing"]) =>
      render("personal", true, {}, { planId, reason: "own-plan", billing });
    expect(card(own("explorer", "monthly"), "explorer")).toContain("Active");
    expect(card(own("basic", null), "basic")).toContain("Active");
    expect(own("basic", null)).not.toContain("all slideshows are available");
  });

  it("claims no plan while nothing is sold", () => {
    const html = render("personal", true);
    expect(html).toContain("You have bought nothing");
    expect(periodOf(html)).toBe("monthly");
    for (const id of PERSON) expect(card(html, id)).not.toContain("Active");
  });
});

describe("Family storage on the web", () => {
  it("marks the family's plan, and recommends only what is above it", () => {
    const plus = render("family", true);
    expect(card(plus, "plus")).toContain("Active");
    expect(plus).not.toContain("Recommended");
    const free = render("family", true, { plan: "free" });
    expect(card(free, "free")).toContain("Active");
    expect(card(free, "plus")).toContain("Recommended");
  });

  it("marks Max, yearly, for a founder family", () => {
    const html = render("family", true, { plan: "founder" }, founder);
    expect(periodOf(html)).toBe("yearly");
    expect(card(html, "max")).toMatch(/Active.*a year.*Family(&#x27;|')s plan/);
    expect(card(html, "free") + card(html, "plus")).not.toContain("Active");
    expect(html).not.toMatch(/not for sale|another of your families/);
    expect(html).not.toContain("Recommended");
  });

  it("shows what each plan holds in the same three lines", () => {
    const html = render("family", true);
    const lines = (id: string) => [...card(html, id).matchAll(/<li>([^<]*)<\/li>/g)].map((m) => m[1]);
    expect(FAMILY.map(lines)).toEqual([
      ["2 family members", "5 vacations", "5 photos per vacation"],
      ["5 family members", "50 vacations", "20 GB of photos"],
      ["10 family members", "250 vacations", "80 GB of photos"],
    ]);
  });

  it("shows a member no plans, and whom to ask", () => {
    const html = render("family", true, { isAdmin: false });
    expect(cardsOf(html)).toEqual([]);
    expect(html).toContain("Alex and Bo. Ask them");
  });

  it("has no live button for a paid plan", () => {
    const buttons = render("family", true, { plan: "free" }).match(/<button(?![^>]*role="tab")[^>]*>/g) ?? [];
    expect(buttons).toHaveLength(2);
    for (const b of buttons) expect(b).toContain("disabled");
  });

  it("shows how full the family's plan is", () => {
    const GB = 1024 ** 3;
    const used = (usedBytes: number) =>
      render("family", true, { storage: { usedBytes, limitBytes: 20 * GB, fraction: null, overLimit: false, full: false } });
    expect(used(5 * GB)).toContain("5 of 20 GB, 25%");
    expect(used(5 * GB)).not.toMatch(/Almost full|Storage is full/);
    expect(used(16 * GB)).toContain("Almost full");
    expect(used(20 * GB)).toContain("Storage is full");
  });

  it("counts vacations on a plan that does", () => {
    const html = render("family", true, { plan: "free", counts: { used: 3, max: 5, photosPerVacation: 5 } });
    expect(html).toContain("3 of 5 vacations, 60%");
    expect(html).toContain("Up to 5 photos in each");
  });

  it("works without a family", () => {
    expect(render("family", true, null)).toContain("not in a family yet");
  });
});

describe("SubscriptionSettings in the iPhone app", () => {
  // App Store guideline 3.1.3(f).
  const expectNothingForSale = (html: string) => {
    expect(cardsOf(html)).toEqual([]);
    expect(html).not.toMatch(/\d kr\b|\/subscriptions|[Pp]aid|[Pp]ay\b|bought|for sale|Opens soon|Recommended/);
    expect(html.match(/<button/g)).toHaveLength(2);
    expect(tabsOf(html)).toHaveLength(2);
    expect(html).toContain("Active<");
  };

  it("shows no price, no plan to buy and no link when the server knows the app", () => {
    for (const tab of ["personal", "family"] as const) {
      for (const plan of ["free", "plus", "founder"]) {
        for (const access of [open, founder]) expectNothingForSale(render(tab, false, { plan }, access));
      }
    }
    expect(render("family", false)).toContain("progressbar");
  });

  it("shows none either when only the browser side knows it", () => {
    shell.inApp = true;
    for (const tab of ["personal", "family"] as const) expectNothingForSale(render(tab, true, { plan: "founder" }, founder));
  });
});
