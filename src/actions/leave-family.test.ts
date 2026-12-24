// What someone keeps and loses when they leave a family, for every action that
// takes people out of one. The database is a small one in memory that carries out
// the real where clauses: only the operators of drizzle-orm are replaced.
import { beforeEach, describe, expect, it, vi } from "vitest";

type Col = { table: unknown; name: string };
type Row = Record<string, unknown>;
type Test = (row: Row) => boolean;

const h = vi.hoisted(() => ({
  viewer: {} as Record<string, unknown>,
  tables: new Map<unknown, Record<string, unknown>[]>(),
  // Whether a transaction is open, noted for every delete.
  inTx: false,
  deletes: [] as { table: unknown; inTx: boolean }[],
}));

vi.mock("drizzle-orm", async (actual) => {
  const isCol = (x: unknown): x is Col => typeof x === "object" && x !== null && "table" in x && "name" in x;
  // Columns of a joined table are read from the same row, by table and name.
  const read = (row: Row, x: unknown) => (isCol(x) ? (row as unknown as Map<unknown, Row>).get(x.table)?.[x.name] : x);
  const list = (x: unknown): unknown[] => (Array.isArray(x) ? x : (x as { values(): unknown[] }).values());
  return {
    ...(await actual<object>()),
    eq: (a: unknown, b: unknown): Test => (r) => read(r, a) === read(r, b),
    inArray: (a: unknown, b: unknown): Test => (r) => list(b).includes(read(r, a)),
    notInArray: (a: unknown, b: unknown): Test => (r) => !list(b).includes(read(r, a)),
    and: (...tests: (Test | undefined)[]): Test => (r) => tests.every((t) => !t || t(r)),
  };
});
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/db/schema", () => vi.importActual("../db/schema"));
vi.mock("@/db/auth-schema", () => vi.importActual("../db/auth-schema"));
vi.mock("@/lib/access-policy", () => vi.importActual("../lib/access-policy"));
vi.mock("@/lib/action-result", () => vi.importActual("../lib/action-result"));
vi.mock("@/lib/family-admin", () => vi.importActual("../lib/family-admin"));
vi.mock("@/lib/family-leave", () => vi.importActual("../lib/family-leave"));
vi.mock("@/lib/home-family", () => vi.importActual("../lib/home-family"));
vi.mock("@/lib/members", () => vi.importActual("../lib/members"));
vi.mock("@/lib/own-family", () => vi.importActual("../lib/own-family"));
vi.mock("@/lib/person-colors", () => vi.importActual("../lib/person-colors"));
vi.mock("@/lib/plans", () => vi.importActual("../lib/plans"));
vi.mock("@/lib/share-rules", () => vi.importActual("../lib/share-rules"));
vi.mock("@/lib/signup", () => vi.importActual("../lib/signup"));
vi.mock("@/lib/notifications/announce", () => ({ announceCreated: vi.fn(), announceJoined: vi.fn(), announceShared: vi.fn(), announceTagged: vi.fn() }));
vi.mock("@/lib/color-queries", () => ({ colorTaken: vi.fn() }));
vi.mock("@/lib/invite-server", () => ({ sendInvite: vi.fn() }));
vi.mock("@/lib/r2", () => ({ deleteObjects: vi.fn(), r2Configured: () => false }));
vi.mock("@/lib/access", () => ({ getAdminOrNull: async () => h.viewer, getViewerOrNull: async () => h.viewer }));
vi.mock("@/db", () => {
  const rowsOf = (table: unknown) => h.tables.get(table) ?? [];
  const pick = (cols: Record<string, Col> | undefined, row: Map<unknown, Row>) =>
    cols ? Object.fromEntries(Object.entries(cols).map(([k, c]) => [k, row.get(c.table)?.[c.name] ?? null])) : {};
  const matches = (test: unknown, row: unknown) => (typeof test === "function" ? (test as (r: unknown) => boolean)(row) : true);

  const select = (cols: Record<string, Col>) => ({
    from: (table: unknown) => {
      let rows = rowsOf(table).map((r) => new Map([[table, r]]));
      const done = () => rows.map((r) => pick(cols, r));
      const query = {
        leftJoin: (other: unknown, on: unknown) => {
          rows = rows.flatMap((r) => {
            const hits = rowsOf(other).map((o) => new Map([...r, [other, o]])).filter((j) => matches(on, j));
            return hits.length > 0 ? hits : [r];
          });
          return query;
        },
        where: (test: unknown) => {
          rows = rows.filter((r) => matches(test, r));
          return query;
        },
        orderBy: () => query,
        limit: () => query,
        for: () => query,
        // As a subquery: its one column.
        values: () => done().map((r) => Object.values(r)[0]),
        then: (ok: (v: unknown) => unknown, no: (e: unknown) => unknown) => Promise.resolve(done()).then(ok, no),
      };
      return query;
    },
  });
  const db = {
    select,
    insert: (table: { [k: string]: unknown }) => ({
      values: (rows: Row[]) => ({
        onConflictDoNothing: async () => {
          for (const r of rows) {
            const row = Object.fromEntries(Object.entries(r).map(([k, v]) => [(table[k] as Col).name, v]));
            if (!rowsOf(table).some((x) => Object.entries(row).every(([k, v]) => x[k] === v))) rowsOf(table).push(row);
          }
        },
      }),
    }),
    delete: (table: unknown) => ({
      where: (test: unknown) => {
        h.deletes.push({ table, inTx: h.inTx });
        const gone = rowsOf(table).filter((r) => matches(test, new Map([[table, r]])));
        h.tables.set(table, rowsOf(table).filter((r) => !gone.includes(r)));
        return Object.assign(Promise.resolve(), {
          returning: async (cols: Record<string, Col>) => gone.map((r) => pick(cols, new Map([[table, r]]))),
        });
      },
    }),
    query: { people: { findFirst: async () => ({ id: "found" }) } },
    transaction: async (run: (tx: unknown) => unknown) => {
      h.inTx = true;
      try {
        return await run(db);
      } finally {
        h.inTx = false;
      }
    },
  };
  return { getDb: () => db };
});

import { families, familyPeople, members, people, tripPeople, trips, tripShares } from "../db/schema";
import { canSeeTrip, type Viewer } from "../lib/access-policy";
import { FAMILY_FULL } from "../lib/home-family";
import { PLANS } from "../lib/plans";
import { addPerson, setFamilyPeople, setPersonFamilies } from "./family";
import { addToOwnFamily, removeFromOwnFamily } from "./own-family";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const HOLM = id(901);
const LUND = id(902);
const BOSS = id(1);
const ANNA = id(2); // in both families
const BO = id(3); // in Holm only
const [TAGGED, ADDED, SHARED, IN_LUND] = [id(11), id(12), id(13), id(14)];

const inFamily = (family_id: string, person_id: string, role = "member") => ({ family_id, person_id, role });
const share = (trip_id: string, person_id: string) => ({ trip_id, person_id });
const viewer = (personId: string, userId: string): Viewer => ({
  userId, email: "", name: "", role: "member", personId, familyIds: [],
});
// The vacations a person can open, from what is stored now.
function sees(personId: string, userId: string): string[] {
  const of = (table: unknown, tripId: unknown) =>
    h.tables.get(table)!.filter((r) => r.trip_id === tripId).map((r) => r.person_id as string);
  return h.tables
    .get(trips)!
    .filter((t) =>
      canSeeTrip(viewer(personId, userId), {
        createdBy: t.created_by as string,
        personIds: of(tripPeople, t.id),
        sharedPersonIds: of(tripShares, t.id),
      }),
    )
    .map((t) => t.id as string);
}

beforeEach(() => {
  h.viewer = { userId: "u-boss", email: "boss@example.com", name: "Boss", role: "super_admin", personId: BOSS, familyIds: [HOLM] };
  h.deletes = [];
  h.tables = new Map<unknown, Row[]>([
    [families, [{ id: HOLM, self_run: true, plan: "plus" }, { id: LUND, self_run: true, plan: "plus" }]],
    [people, [BOSS, ANNA, BO].map((p) => ({ id: p }))],
    [members, [{ id: "m1", person_id: BOSS, email: "boss@example.com" }]],
    [familyPeople, [inFamily(HOLM, BOSS, "admin"), inFamily(HOLM, ANNA), inFamily(HOLM, BO), inFamily(LUND, ANNA)]],
    [
      trips,
      [
        { id: TAGGED, family_id: HOLM, created_by: "u-boss" },
        { id: ADDED, family_id: HOLM, created_by: "u-anna" },
        { id: SHARED, family_id: HOLM, created_by: "u-boss" },
        { id: IN_LUND, family_id: LUND, created_by: "u-lund" },
      ],
    ],
    [tripPeople, [share(TAGGED, ANNA)]],
    [tripShares, [TAGGED, SHARED, IN_LUND].map((t) => share(t, ANNA)).concat([TAGGED, ADDED, SHARED].map((t) => share(t, BO)))],
  ]);
});

const WAYS: [string, () => Promise<{ ok: boolean }>][] = [
  ["setFamilyPeople", () => setFamilyPeople(HOLM, [BOSS, BO])],
  ["setPersonFamilies", () => setPersonFamilies(ANNA, [LUND])],
  ["removeFromOwnFamily", () => removeFromOwnFamily(HOLM, ANNA)],
];

describe.each(WAYS)("leaving a family through %s", (_name, leave) => {
  it("keeps what they were on, what they added and their other family's vacations, and loses the rest", async () => {
    expect(sees(ANNA, "u-anna")).toEqual([TAGGED, ADDED, SHARED, IN_LUND]);
    expect(await leave()).toEqual({ ok: true });
    expect(h.tables.get(familyPeople)!.filter((r) => r.person_id === ANNA)).toEqual([inFamily(LUND, ANNA)]);
    expect(sees(ANNA, "u-anna")).toEqual([TAGGED, ADDED, IN_LUND]);
    expect(h.tables.get(tripShares)!.filter((r) => r.person_id === ANNA)).toEqual([share(IN_LUND, ANNA)]);
  });

  it("changes nothing for those who stay", async () => {
    await leave();
    expect(sees(BO, "u-bo")).toEqual([TAGGED, ADDED, SHARED]);
  });

  it("does it in the same transaction", async () => {
    await leave();
    expect(h.deletes.filter((d) => d.table === tripShares).map((d) => d.inTx)).toEqual([true]);
  });

  it("gives nothing back when they return", async () => {
    await leave();
    expect(await setPersonFamilies(ANNA, [HOLM, LUND])).toEqual({ ok: true });
    expect(sees(ANNA, "u-anna")).toEqual([TAGGED, ADDED, IN_LUND]);
  });
});

describe("emptying the list", () => {
  it("a family without people: every share on its vacations goes", async () => {
    expect(await setFamilyPeople(HOLM, [])).toEqual({ ok: true });
    expect(h.tables.get(tripShares)).toEqual([share(IN_LUND, ANNA)]);
  });
  it("a person in no family any more loses the shares of both", async () => {
    expect(await setPersonFamilies(ANNA, [])).toEqual({ ok: true });
    expect(sees(ANNA, "u-anna")).toEqual([TAGGED, ADDED]);
  });
});

it("saving the same people takes no share away", async () => {
  const before = [...h.tables.get(tripShares)!];
  expect(await setFamilyPeople(HOLM, [BOSS, ANNA, BO])).toEqual({ ok: true });
  expect(h.tables.get(tripShares)).toEqual(before);
});

describe("how many people a family's plan holds", () => {
  const NEW = id(4);
  const planIs = (plan: string) => void (h.tables.get(families)!.find((f) => f.id === HOLM)!.plan = plan);
  const inHolm = () => h.tables.get(familyPeople)!.filter((r) => r.family_id === HOLM).length;
  const full = { ok: false, error: FAMILY_FULL, limit: { kind: "people", familyId: HOLM } };
  const ADD: [string, () => Promise<unknown>][] = [
    ["setFamilyPeople", () => setFamilyPeople(HOLM, [BOSS, ANNA, BO, NEW])],
    ["setPersonFamilies", () => setPersonFamilies(NEW, [HOLM])],
    ["addPerson", () => addPerson({ name: "New", familyIds: [HOLM] })],
    ["addToOwnFamily", () => addToOwnFamily({ familyId: HOLM, name: "New", email: "" })],
  ];
  beforeEach(() => void h.tables.get(people)!.push({ id: NEW }));

  // Three people on Free, which holds two: what a change of plan leaves behind.
  it.each(ADD)("%s adds nobody to a family above its limit, and names the limit", async (_name, add) => {
    planIs("free");
    expect(await add()).toEqual(full);
    expect(inHolm()).toBe(3);
  });

  it("adds up to the plan's own number, and founder holds what Max holds", async () => {
    const more = Array.from({ length: PLANS.max.maxPeople - 3 + 1 }, (_, i) => id(20 + i));
    h.tables.get(people)!.push(...more.map((p) => ({ id: p })));
    for (const plan of ["plus", "founder"] as const) {
      planIs(plan);
      while (inHolm() < PLANS[plan].maxPeople) expect(await setPersonFamilies(more[inHolm() - 3], [HOLM])).toEqual({ ok: true });
      expect(await setPersonFamilies(more[inHolm() - 3], [HOLM]), plan).toEqual(full);
    }
    expect(inHolm()).toBe(PLANS.max.maxPeople);
  });

  it("lets a family above its limit lose people and save who is there", async () => {
    planIs("free");
    expect(await setFamilyPeople(HOLM, [BOSS, ANNA, BO])).toEqual({ ok: true });
    expect(await setFamilyPeople(HOLM, [BOSS, ANNA])).toEqual({ ok: true });
    expect(await setPersonFamilies(BO, [HOLM])).toEqual(full);
  });
});
