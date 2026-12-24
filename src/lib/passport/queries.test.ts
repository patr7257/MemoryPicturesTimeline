import { drizzle } from "drizzle-orm/pg-proxy";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ db: null as unknown, scope: null as unknown }));
vi.mock("server-only", () => ({}));
// The path alias is not set up in the tests.
vi.mock("@/db/schema", () => vi.importActual("../../db/schema"));
vi.mock("@/db/auth-schema", () => vi.importActual("../../db/auth-schema"));
vi.mock("@/lib/access-policy", () => vi.importActual("../access-policy"));
vi.mock("@/lib/country-catalog", () => vi.importActual("../country-catalog"));
vi.mock("@/lib/country-lookup", () => vi.importActual("../country-lookup"));
vi.mock("@/lib/country-queries", () => vi.importActual("../country-queries"));
vi.mock("@/lib/family-queries", () => vi.importActual("../family-queries"));
vi.mock("@/lib/person-colors", () => vi.importActual("../person-colors"));
vi.mock("@/lib/photo-move", () => vi.importActual("../photo-move"));
vi.mock("@/db", () => ({ getDb: () => state.db }));
vi.mock("@/lib/access", () => ({ visibleTripIds: async () => new Set() }));
vi.mock("@/lib/active-family-queries", () => ({ getFamilyScope: async () => state.scope }));
vi.mock("./stamp-source", () => ({
  designOf: () => ({ code2: null, code3: null, frame: 0, ink: 0, motif: null, shape: null }),
  regionOf: () => "region",
}));

import type { Viewer } from "../access-policy";
import { getPassportView, getRankProgress } from "./queries";

const ME = "11111111-1111-4111-8111-111111111111";
const RELATIVE = "22222222-2222-4222-8222-222222222222";
const STRANGER = "33333333-3333-4333-8333-333333333333";
const FAMILY = "44444444-4444-4444-8444-444444444444";
const NAMES: Record<string, string> = { [ME]: "Me", [RELATIVE]: "Relative", [STRANGER]: "Stranger" };
const viewer: Viewer = { userId: "user-me", email: "me@example.test", name: "Me", role: "member", personId: ME, familyIds: [FAMILY] };

// Answers the few reads that decide who exists; everything else is empty.
let queries: string[] = [];
let events: () => unknown[][] = () => [];
function fakeDb() {
  return drizzle(async (sql, params) => {
    queries.push(sql);
    const asked = Object.keys(NAMES).filter((id) => params.includes(id));
    if (sql.includes('from "xp_events"')) return { rows: events() };
    if (sql.includes('from "people" left join')) {
      return { rows: asked.map((id) => [id, false, id === STRANGER ? "55555555-5555-4555-8555-555555555555" : FAMILY]) };
    }
    if (sql.includes('from "people"')) return { rows: asked.map((id) => [id, NAMES[id], false]) };
    if (sql.includes('from "members" inner join "user"') && !sql.includes('"invited_by" in')) {
      return { rows: asked.map((id) => [id, id === ME ? "user-me" : `user-${id}`]) };
    }
    return { rows: [] };
  });
}

beforeEach(() => {
  queries = [];
  events = () => [];
  state.db = fakeDb();
  const people = [ME, RELATIVE].map((id) => ({ id, name: NAMES[id], color: null }));
  const family = { id: FAMILY, name: "Ours", memberIds: [ME, RELATIVE] };
  state.scope = { families: [family], active: family, activeOnly: [family], people };
});

describe("getPassportView", () => {
  it("is null for someone the viewer may not see, an unknown id and a malformed one, reading no vacation", async () => {
    for (const id of [STRANGER, "66666666-6666-4666-8666-666666666666", "nonsense"]) {
      expect(await getPassportView(viewer, id)).toBeNull();
    }
    expect(queries.some((q) => q.includes('from "trips"') || q.includes('from "photos"'))).toBe(false);
  });

  it("is null for a login without a person", async () => {
    expect(await getPassportView({ ...viewer, personId: null, familyIds: [] }, null)).toBeNull();
  });

  it("shows XP lines on your own passport, only the total on a relative's", async () => {
    const own = await getPassportView(viewer, null);
    expect(own).toMatchObject({ isOwn: true, person: { name: "Me", familyName: "Ours" } });
    expect(own?.xpLines).not.toBeNull();
    const other = await getPassportView(viewer, RELATIVE);
    expect(other).toMatchObject({ isOwn: false, xpLines: null, challenges: null });
    expect(other?.ranking.map((r) => r.personId).sort()).toEqual([ME, RELATIVE]);
  });

  it("ranks the viewer alone without a family", async () => {
    state.scope = { families: [], active: null, activeOnly: [], people: [ME, RELATIVE].map((id) => ({ id, name: NAMES[id], color: null })) };
    expect((await getPassportView(viewer, null))?.ranking.map((r) => r.personId)).toEqual([ME]);
  });

  it("reads no more for more people", async () => {
    await getPassportView(viewer, null);
    const forTwo = queries.length;
    queries = [];
    state.scope = { families: [], active: null, activeOnly: [], people: [{ id: ME, name: "Me", color: null }] };
    await getPassportView(viewer, null);
    expect(queries).toHaveLength(forTwo);
  });

  it("never selects a country note or a caption", async () => {
    await getPassportView(viewer, null);
    expect(queries.filter((q) => q.includes('"note"'))).toEqual([]);
    expect(queries.filter((q) => /select[^;]*"caption"(?!, '')/.test(q))).toEqual([]);
  });
});

describe("before the xp_events table exists", () => {
  it("everything still works, without activity", async () => {
    events = () => {
      throw Object.assign(new Error('relation "xp_events" does not exist'), { code: "42P01" });
    };
    const own = await getPassportView(viewer, null);
    expect(own?.challenges).toEqual([]);
    expect(own?.progress.xp).toBe(0);
    expect((await getRankProgress(viewer))?.rank.name).toBe("Daydreamer");
  });

  it("another failure is not swallowed on the page, and never breaks the navigation", async () => {
    events = () => {
      throw Object.assign(new Error("down"), { code: "57P01" });
    };
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(getPassportView(viewer, null)).rejects.toThrow();
    expect(await getRankProgress(viewer)).toBeNull();
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
  });
});
