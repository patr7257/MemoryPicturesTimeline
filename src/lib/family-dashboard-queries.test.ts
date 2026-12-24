import { drizzle } from "drizzle-orm/pg-proxy";
import { beforeEach, describe, expect, it, vi } from "vitest";

// The statements, against no database: what they ask for is the privacy rule.
const asked = vi.hoisted(() => ({ list: [] as { sql: string; params: unknown[] }[], visible: "all" as "all" | Set<string> }));
vi.mock("server-only", () => ({}));
vi.mock("@/db", () => ({
  getDb: () =>
    drizzle(async (sql, params) => {
      asked.list.push({ sql, params });
      return { rows: [] };
    }),
}));
vi.mock("@/db/schema", () => vi.importActual("../db/schema"));
vi.mock("@/lib/access", () => ({ visibleTripIds: async () => asked.visible }));
vi.mock("@/lib/countries", () => vi.importActual("./countries"));
vi.mock("@/lib/country-queries", () => ({ getVisitedByPerson: async () => ({ p1: ["208", "250"], p2: ["250"] }) }));
vi.mock("@/lib/usage-queries", () => ({ vacationsIn: async () => 25 }));

import type { Viewer } from "./access-policy";
import { getFamilyFigures } from "./family-dashboard-queries";

const FAMILY = "11111111-1111-4111-8111-111111111111";
const TRIP = "22222222-2222-4222-8222-222222222222";
const viewer: Viewer = { userId: "u1", email: "bo@example.com", name: "Bo", role: "member", personId: "p1", familyIds: [FAMILY] };
const read = () => getFamilyFigures(viewer, { id: FAMILY, memberIds: ["p1", "p2"] });

beforeEach(() => {
  asked.list = [];
  asked.visible = "all";
});

describe("getFamilyFigures", () => {
  it("counts photos, days and years only in vacations the viewer may open", async () => {
    asked.visible = new Set([TRIP]);
    await read();
    expect(asked.list).toHaveLength(3);
    for (const q of asked.list) {
      expect(q.sql).toMatch(/where \("trips"\."family_id" = \$1 and "trips"\."id" in \(\$2\)\)/);
      expect(q.params).toEqual([FAMILY, TRIP]);
    }
  });

  it("finds none for a viewer who may open none, and keeps the plain number the plan counts", async () => {
    asked.visible = new Set();
    expect(await read()).toMatchObject({ vacations: 25, seen: 0, photos: 0, days: 0, years: 0, firstYear: null });
    for (const q of asked.list) expect(q.sql).toMatch(/and false\)/);
  });

  it("counts a country once however many of the family were there", async () => {
    expect(await read()).toMatchObject({ countries: 2, sharedCountries: 1 });
  });

  it("counts a day once, and none after today", async () => {
    await read();
    const days = asked.list.find((q) => q.sql.includes("generate_series"))!.sql;
    expect(days).toContain("count(distinct away.day)");
    expect(days).toContain(`least(coalesce("trips"."end_date", "trips"."start_date"), (now() at time zone 'Europe/Copenhagen')::date)`);
    expect(days).toContain('from "trips" cross join lateral generate_series("trips"."start_date"::timestamp, ');
  });
});
