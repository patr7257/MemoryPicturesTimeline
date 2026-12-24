import { drizzle } from "drizzle-orm/pg-proxy";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  queries: [] as { sql: string; params: unknown[] }[],
  answer: (): unknown[][] => [],
}));
vi.mock("server-only", () => ({}));
// The path alias is not set up in the tests.
vi.mock("@/db/schema", () => vi.importActual("../../db/schema"));
vi.mock("@/lib/passport/events", () => vi.importActual("../passport/events"));
vi.mock("@/db", () => ({
  getDb: () =>
    drizzle(async (sql, params) => {
      state.queries.push({ sql, params });
      return { rows: state.answer() };
    }),
}));

import { addNotifications, cleanUpNotifications, knownRanks, markNotificationsRead, readNotifications } from "./store";

const failWith = (code: string) => () => {
  throw Object.assign(new Error("db"), { code });
};
const event = { type: "trip_shared", key: "k", tripId: "t1" } as const;

beforeEach(() => {
  state.queries = [];
  state.answer = () => [];
});

describe("while the table does not exist", () => {
  it("nothing is listed and nothing breaks", async () => {
    state.answer = failWith("42P01");
    expect(await addNotifications(["a"], event)).toBeNull();
    expect(await readNotifications("a")).toEqual([]);
    expect(await knownRanks(["a"])).toBeNull();
    await expect(markNotificationsRead("a", "all")).resolves.toBeUndefined();
    await expect(cleanUpNotifications()).resolves.toBeUndefined();
  });
  it("another failure is not hidden", async () => {
    state.answer = failWith("57014");
    await expect(addNotifications(["a"], event)).rejects.toThrow();
    await expect(readNotifications("a")).rejects.toThrow();
  });
});

describe("addNotifications", () => {
  it("leaves a row that is already there alone, and says who got one", async () => {
    state.answer = () => [["b"]];
    expect(await addNotifications(["a", "b"], event)).toEqual(["b"]);
    expect(state.queries[0].sql).toContain("on conflict do nothing");
  });
  it("renews a growing one only when something newer happened", async () => {
    await addNotifications(["a"], { ...event, at: new Date("2026-12-24T10:00:00.000Z"), grows: true });
    expect(state.queries[0].sql).toMatch(
      /on conflict \("user_id","key"\) do update set "created_at" = \$\d+, "read_at" = \$\d+ where "notifications"\."created_at" < \$\d+/,
    );
  });
});

describe("the daily clean-up", () => {
  it("removes read ones after 90 days and all above 200 a person, never a rank", async () => {
    await cleanUpNotifications(new Date("2026-12-24T00:00:00.000Z"));
    const [old, cap] = state.queries;
    expect(old.sql).toContain('"read_at" is not null');
    expect(old.sql).toContain("->> 'level' is null");
    expect(old.params).toEqual(["2026-09-25T00:00:00.000Z"]);
    expect(cap.sql).toContain('partition by "user_id" order by "created_at" desc');
    expect(cap.sql).toContain("->> 'level' is null");
    expect(cap.params).toEqual([200]);
  });
});

describe("markNotificationsRead", () => {
  it("only ever touches the viewer's own", async () => {
    await markNotificationsRead("a", "k");
    await markNotificationsRead("a", "all");
    for (const q of state.queries) expect(q.sql).toContain('"user_id" = ');
    expect(state.queries[0].params.slice(1)).toEqual(["a", "k"]);
    expect(state.queries[1].params.slice(1)).toEqual(["a"]);
  });
});
