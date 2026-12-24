// What the server lets through, with the switch on and off. The database, the
// session and the plans are stand-ins; the rules are the real ones.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  enforced: true,
  cookie: undefined as string | undefined,
  ua: "Mozilla/5.0 Safari/604.1",
  plans: ["free"] as string[],
  bought: new Map<string, { planId: string; billing: string }>(),
  rows: [] as { userId: string; plan: string }[],
  viewer: { userId: "u1", personId: "11111111-1111-4111-8111-111111111111", familyIds: ["f"], role: "member" },
  cores: [] as string[],
  // The real plans, with the switch in the hands of the test.
  withSwitch(real: object): object {
    return Object.defineProperty({ ...real }, "PERSON_PLANS_ENFORCED", { get: () => h.enforced, enumerable: true });
  },
}));
vi.mock("server-only", () => ({}));
vi.mock("react", async (actual) => ({ ...(await actual<object>()), cache: (f: unknown) => f }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (h.cookie ? { value: h.cookie } : undefined) }),
  headers: async () => new Headers({ "user-agent": h.ua }),
}));
vi.mock("./plans", async (actual) => h.withSwitch(await actual<object>()));
vi.mock("@/lib/plans", async () => h.withSwitch(await vi.importActual<object>("./plans")));
vi.mock("@/db", () => {
  const q = { from: () => q, innerJoin: () => q, where: async () => h.rows };
  return { getDb: () => ({ select: () => q }) };
});
vi.mock("@/db/schema", () => vi.importActual("../db/schema"));
vi.mock("@/db/auth-schema", () => vi.importActual("../db/auth-schema"));
vi.mock("@/lib/action-result", () => vi.importActual("./action-result"));
vi.mock("@/lib/app-shell", () => vi.importActual("./app-shell"));
vi.mock("@/lib/features", () => vi.importActual("./features"));
vi.mock("@/lib/person-access", () => vi.importActual("./person-access"));
vi.mock("@/lib/plan-preview", () => vi.importActual("./plan-preview"));
vi.mock("@/lib/upgrade", () => vi.importActual("./upgrade"));
vi.mock("@/lib/payments", () => ({ boughtPersonPlans: async () => h.bought, checkoutFor: () => null }));
vi.mock("@/lib/usage-queries", () => ({ plansOf: async () => h.plans }));
// For the country actions.
vi.mock("@/lib/feature-access", () => vi.importActual("./feature-access"));
vi.mock("@/lib/access", () => ({ getViewer: async () => h.viewer }));
vi.mock("@/lib/access-policy", () => vi.importActual("./access-policy"));
vi.mock("@/lib/country-queries", () => ({ getPersonTarget: vi.fn() }));
vi.mock("@/lib/countries", () => ({ currentYearIn: () => 2026, YEAR_ZONE: "UTC" }));
vi.mock("@/lib/country-actions-core", () => {
  const core = (name: string) => async () => {
    h.cores.push(name);
    return { ok: true };
  };
  return {
    setCountryStatusCore: core("status"),
    setCountryYearCore: core("year"),
    setCountryNoteCore: core("note"),
    removeCountryCore: core("remove"),
  };
});

import { removeCountry, setCountryNote, setCountryStatus, setCountryYear } from "../actions/countries";
import type { Viewer } from "./access-policy";
import { getLockedOffers, mayUse, refuseFeature, usersWhoMayUse } from "./feature-access";
import { FEATURE_IDS } from "./features";

const viewer = h.viewer as unknown as Viewer;
const locked = async () => Object.keys(await getLockedOffers(viewer));

beforeEach(() => {
  Object.assign(h, { enforced: true, cookie: undefined, ua: "Mozilla/5.0 Safari/604.1", plans: ["free"], bought: new Map(), rows: [], cores: [] });
});
afterEach(() => vi.unstubAllEnvs());

describe("one viewer", () => {
  it("with the switch off, nothing is locked or refused", async () => {
    h.enforced = false;
    expect(await locked()).toEqual([]);
    for (const f of FEATURE_IDS) expect(await refuseFeature(viewer, f)).toBeNull();
  });

  it("with it on, Basic is refused, and what was bought is open", async () => {
    expect(await locked()).toEqual(FEATURE_IDS);
    expect(await refuseFeature(viewer, "countries")).toEqual({ ok: false, error: "Countries: part of Explorer.", feature: "countries" });
    h.bought = new Map([["u1", { planId: "explorer", billing: "monthly" }]]);
    expect(await mayUse(viewer, "countries")).toBe(true);
    expect(await mayUse(viewer, "countries_globe")).toBe(false);
  });

  it("locks nothing for a founder family", async () => {
    h.plans = ["free", "founder"];
    expect(await locked()).toEqual([]);
  });

  it("obeys the preview in development only", async () => {
    h.enforced = false;
    h.plans = ["founder"];
    h.cookie = "basic";
    expect(await locked()).toEqual([]);
    vi.stubEnv("NODE_ENV", "development");
    expect(await locked()).toEqual(FEATURE_IDS);
    vi.stubEnv("NODE_ENV", "production");
    expect(await locked()).toEqual([]);
  });

  it("sends the iPhone app no price", async () => {
    expect(JSON.stringify(await getLockedOffers(viewer))).toMatch(/\d+ kr/);
    h.ua = "Mozilla/5.0 VacationTimelineApp";
    expect(JSON.stringify(await getLockedOffers(viewer))).not.toMatch(/\d+ kr|\/subscription|Opens soon/);
  });
});

describe("the daily job", () => {
  it("reminds only those whose plan holds it, and everyone while the switch is off", async () => {
    h.rows = [{ userId: "founder", plan: "founder" }, { userId: "basic", plan: "max" }];
    h.bought = new Map([["explorer", { planId: "explorer", billing: "yearly" }]]);
    const all = ["founder", "basic", "explorer", "nobody"];
    expect(await usersWhoMayUse(all, "on_this_day")).toEqual(["founder", "explorer"]);
    h.enforced = false;
    expect(await usersWhoMayUse(all, "on_this_day")).toEqual(all);
  });
});

describe("the country actions", () => {
  const P = h.viewer.personId;
  const all = () =>
    Promise.all([
      setCountryStatus(P, "208", "visited"),
      setCountryStatus(P, "208", "wishlist"),
      setCountryYear(P, "208", 2019),
      setCountryNote(P, "208", "x"),
      removeCountry(P, "208", true),
    ]);

  it("write nothing for Basic, and say which feature it was", async () => {
    expect((await all()).map((r) => !r.ok && r.feature)).toEqual(["countries", "wishlist", "country_details", "country_details", "countries"]);
    expect(h.cores).toEqual([]);
  });

  it("go through for everyone while the switch is off", async () => {
    h.enforced = false;
    expect((await all()).every((r) => r.ok)).toBe(true);
    expect(h.cores).toHaveLength(5);
  });
});
