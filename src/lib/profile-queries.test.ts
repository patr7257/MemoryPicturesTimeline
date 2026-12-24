import { drizzle } from "drizzle-orm/pg-proxy";
import { describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  answer: (): unknown[][] => [],
  people: [{ id: "me", name: "Alex Holm", color: "blue" }],
}));
vi.mock("server-only", () => ({}));
// The path alias is not set up in the tests.
vi.mock("@/db/schema", () => vi.importActual("../db/schema"));
vi.mock("@/lib/color-queries", () => ({ colorsNear: async () => [] }));
vi.mock("@/lib/passport/events", () => vi.importActual("./passport/events"));
vi.mock("@/lib/person-colors", () => vi.importActual("./person-colors"));
vi.mock("@/lib/profile", () => vi.importActual("./profile"));
vi.mock("@/db", () => ({ getDb: () => drizzle(async () => ({ rows: state.answer() })) }));
vi.mock("@/lib/active-family-queries", () => ({ getFamilyScope: async () => ({ people: state.people }) }));
vi.mock("@/lib/family-queries", () => ({ getVisiblePeople: async () => state.people }));

import type { Viewer } from "./access-policy";
import { getOwnAvatar } from "./profile-queries";

const viewer: Viewer = { userId: "u", email: "a@example.test", name: "Alex Holm", role: "member", personId: "me", familyIds: [] };
const failWith = (code: string) => () => {
  throw Object.assign(new Error("db"), { code });
};

describe("getOwnAvatar", () => {
  it("uses the chosen initials", async () => {
    state.answer = () => [["XL"]];
    expect(await getOwnAvatar(viewer)).toEqual({ initials: "XL", color: "#0076c1" });
  });

  it("falls back to the name while the table does not exist", async () => {
    state.answer = failWith("42P01");
    expect(await getOwnAvatar(viewer)).toEqual({ initials: "AH", color: "#0076c1" });
  });

  it("does not hide any other database error", async () => {
    state.answer = failWith("57014");
    await expect(getOwnAvatar(viewer)).rejects.toThrow();
  });

  it("is empty for a login without a person", async () => {
    expect(await getOwnAvatar({ ...viewer, personId: null })).toEqual({});
  });
});
