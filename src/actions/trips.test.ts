// The sharing half of the vacation actions, with a fake database: what a request
// with made-up person ids gets, and what a new vacation stores.
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const FAMILY = id(901);
const OTHER = id(902);
const ME = id(1);
const SIS = id(2);
const COUSIN = id(3); // in the viewer's other family
const STRANGER = id(4);
const TRIP = id(500);

type Row = Record<string, unknown>;
const h = vi.hoisted(() => ({
  viewer: {} as Record<string, unknown>,
  rows: new Map<unknown, Record<string, unknown>[]>(),
  writes: [] as { table: unknown; rows: Record<string, unknown>[]; inTx: boolean }[],
  deletes: [] as unknown[],
  afters: [] as (() => unknown)[],
  updates: [] as { table: unknown; inTx: boolean }[],
  vacations: 0,
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/server", () => ({ after: (fn: () => unknown) => void h.afters.push(fn) }));
vi.mock("@/db/schema", () => vi.importActual("../db/schema"));
vi.mock("@/lib/access-policy", () => vi.importActual("../lib/access-policy"));
vi.mock("@/lib/action-result", () => vi.importActual("../lib/action-result"));
vi.mock("@/lib/family-admin", () => vi.importActual("../lib/family-admin"));
vi.mock("@/lib/home-family", () => vi.importActual("../lib/home-family"));
vi.mock("@/lib/photo-location", () => vi.importActual("../lib/photo-location"));
vi.mock("@/lib/quota", () => vi.importActual("../lib/quota"));
vi.mock("@/lib/share-rules", () => vi.importActual("../lib/share-rules"));
vi.mock("@/lib/trip-delete", () => vi.importActual("../lib/trip-delete"));
vi.mock("@/lib/auto-visited-sync", () => ({ syncVisitedForTrip: vi.fn() }));
vi.mock("@/lib/notifications/announce", () => ({ announceCreated: vi.fn(), announceJoined: vi.fn(), announceShared: vi.fn(), announceTagged: vi.fn() }));
vi.mock("@/lib/push/copy", () => ({ tripCreatedPayload: vi.fn() }));
vi.mock("@/lib/push/send", () => ({ broadcastPush: vi.fn() }));
vi.mock("@/lib/r2", () => ({ deleteObjects: vi.fn(), r2Configured: () => false }));
vi.mock("@/lib/usage-queries", () => ({ photosIn: async () => 0, vacationsIn: async () => h.vacations }));
vi.mock("@/lib/access", () => ({
  getViewer: async () => h.viewer,
  tripAudienceUserIds: vi.fn(),
  findVisibleTrip: async (_v: unknown, tripId: string) =>
    tripId === TRIP ? { id: TRIP, createdBy: "u-me", familyId: FAMILY } : null,
}));
vi.mock("@/lib/family-queries", () => ({
  getPersonFacts: async (ids: string[]) => {
    const all = [
      { id: ME, familyIds: [FAMILY, OTHER] },
      { id: SIS, familyIds: [FAMILY] },
      { id: COUSIN, familyIds: [OTHER] },
      { id: STRANGER, familyIds: [id(903)] },
    ];
    return new Map(all.filter((p) => ids.includes(p.id)).map((p) => [p.id, p]));
  },
}));
vi.mock("@/lib/share-queries", () => ({
  getTripSharing: vi.fn(),
  shareFamily: async () => ({ id: FAMILY, name: "Holm", memberIds: [ME, SIS] }),
}));
vi.mock("@/db", () => {
  const reader = (inTx: boolean) => ({
    select: () => ({
      from: (table: unknown) => {
        const result = Promise.resolve(h.rows.get(table) ?? []);
        return { where: () => Object.assign(result, { for: () => result }) };
      },
    }),
    insert: (table: unknown) => ({
      values: (v: Row | Row[]) => {
        h.writes.push({ table, rows: Array.isArray(v) ? v : [v], inTx });
        return { returning: async () => [{ id: TRIP }], onConflictDoNothing: async () => {} };
      },
    }),
    delete: (table: unknown) => ({ where: async () => void h.deletes.push(table) }),
    update: (table: unknown) => ({ set: () => ({ where: async () => void h.updates.push({ table, inTx }) }) }),
  });
  return {
    getDb: () => ({
      ...reader(false),
      query: { families: { findFirst: async () => ({ id: FAMILY }) } },
      transaction: (run: (tx: unknown) => unknown) => run(reader(true)),
    }),
  };
});

import { families, familyPeople, tripPeople, trips, tripShares } from "../db/schema";
import { SHARE_OUTSIDE, TRIP_NOT_FOUND } from "../lib/share-rules";
import { PLANS } from "../lib/plans";
import { VACATIONS_FULL } from "../lib/quota";
import { createTrip, setTripShares, updateTrip } from "./trips";

const member = { userId: "u-me", email: "me@example.com", name: "Me", role: "member", personId: ME, familyIds: [FAMILY, OTHER] };
const written = (table: unknown) => h.writes.filter((w) => w.table === table);
const input = { title: "Skagen", startDate: "2026-07-01", familyId: FAMILY, personIds: [ME] };

beforeEach(() => {
  h.viewer = member;
  h.rows = new Map<unknown, Row[]>([
    [familyPeople, [{ personId: ME }, { personId: SIS }]],
    [tripPeople, [{ personId: ME }]],
    [tripShares, []],
  ]);
  h.writes = [];
  h.deletes = [];
  h.afters = [];
  h.updates = [];
  h.vacations = 0;
});

describe("how many vacations a family's plan holds", () => {
  const planIs = (plan: string) => h.rows.set(families, [{ plan }]);
  const full = (familyId: string) => ({ ok: false, error: VACATIONS_FULL, limit: { kind: "vacations", familyId } });

  it("takes the last one and refuses at and above the limit", async () => {
    for (const { id: plan, maxVacations } of Object.values(PLANS)) {
      planIs(plan);
      h.vacations = maxVacations - 1;
      expect((await createTrip(input)).ok, plan).toBe(true);
      h.writes = [];
      for (const n of [maxVacations, maxVacations + 3]) {
        h.vacations = n;
        expect(await createTrip(input), plan).toEqual(full(FAMILY));
      }
      expect(h.writes).toEqual([]);
    }
  });

  it("holds the family a vacation is moved to to its own plan, in one transaction", async () => {
    planIs("plus");
    h.vacations = PLANS.plus.maxVacations;
    expect(await updateTrip({ id: TRIP, familyId: OTHER })).toEqual(full(OTHER));
    expect(h.updates).toEqual([]);
    h.vacations -= 1;
    expect(await updateTrip({ id: TRIP, familyId: OTHER })).toEqual({ ok: true });
    expect(h.updates).toEqual([{ table: trips, inTx: true }]);
  });

  it("still saves a change to a vacation of a family above its limit", async () => {
    planIs("free");
    h.vacations = 99;
    expect(await updateTrip({ id: TRIP, title: "Skagen again" })).toEqual({ ok: true });
  });
});

describe("createTrip", () => {
  it("shares with everyone in the home family by default, in the same transaction, and tags only who was there", async () => {
    expect(await createTrip(input)).toEqual({ ok: true, id: TRIP });
    expect(written(tripShares)).toEqual([
      { table: tripShares, inTx: true, rows: [{ tripId: TRIP, personId: SIS, sharedBy: "u-me" }] },
    ]);
    expect(written(tripPeople)[0].rows).toEqual([{ tripId: TRIP, personId: ME }]);
  });
  it("stores no share when nobody was picked", async () => {
    expect((await createTrip({ ...input, shareWith: [] })).ok).toBe(true);
    expect(written(tripShares)).toEqual([]);
  });
  it("refuses a made-up person id and writes nothing at all", async () => {
    for (const person of [COUSIN, STRANGER, id(99), "x"]) {
      expect(await createTrip({ ...input, shareWith: [SIS, person] })).toEqual({ ok: false, error: SHARE_OUTSIDE });
    }
    expect(h.writes).toEqual([]);
    expect(h.afters).toEqual([]);
  });
  it("refuses a home family the viewer is not in", async () => {
    h.viewer = { ...member, familyIds: [OTHER] };
    expect((await createTrip(input)).ok).toBe(false);
    expect(written(trips)).toEqual([]);
  });
});

describe("setTripShares", () => {
  it("adds someone from the vacation's family", async () => {
    expect(await setTripShares(TRIP, [SIS])).toEqual({ ok: true });
    expect(written(tripShares)[0].rows).toEqual([{ tripId: TRIP, personId: SIS, sharedBy: "u-me" }]);
  });
  it("refuses a made-up person id, for a super admin too, and writes nothing", async () => {
    for (const viewer of [member, { ...member, role: "super_admin" }]) {
      h.viewer = viewer;
      for (const person of [COUSIN, STRANGER, id(99)]) {
        expect(await setTripShares(TRIP, [SIS, person])).toEqual({ ok: false, error: SHARE_OUTSIDE });
      }
    }
    expect(h.writes).toEqual([]);
    expect(h.deletes).toEqual([]);
  });
  it("says not found for a vacation the viewer cannot see", async () => {
    expect(await setTripShares(id(501), [SIS])).toEqual({ ok: false, error: TRIP_NOT_FOUND });
  });
});

describe("points and stamps", () => {
  it("never read who a vacation is shared with", () => {
    for (const file of ["src/lib/passport/queries.ts", "src/lib/auto-visited-sync.ts"]) {
      expect(readFileSync(file, "utf8"), file).not.toMatch(/tripShares|trip_shares/);
    }
  });
});
