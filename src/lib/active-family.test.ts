import { describe, expect, it } from "vitest";

import { filterTripIds, inActiveFamily, pickActiveFamily } from "./active-family";

const A = { id: "A", memberIds: ["anna", "bo"] };
const B = { id: "B", memberIds: ["bo", "carl"] };
const EMPTY = { id: "E", memberIds: [] };
const trip = (id: string, familyId: string | null, ...personIds: string[]) => ({ id, familyId, personIds });

describe("pickActiveFamily", () => {
  it("keeps the remembered one while it is still theirs", () => {
    expect(pickActiveFamily([A, B], "B", "anna")).toBe(B);
    expect(pickActiveFamily([A, B], "gone", "carl")).toBe(B);
  });
  it("falls back to their own, then one with people, then any", () => {
    expect(pickActiveFamily([A, B], undefined, "carl")).toBe(B);
    expect(pickActiveFamily([EMPTY, A], undefined, null)).toBe(A);
    expect(pickActiveFamily([EMPTY], undefined, null)).toBe(EMPTY);
    expect(pickActiveFamily([], "A", "anna")).toBeNull();
  });
});

describe("inActiveFamily", () => {
  it("takes what is stored there or has someone of the family on it", () => {
    expect(inActiveFamily(trip("1", "A", "carl"), A, [A, B])).toBe(true);
    expect(inActiveFamily(trip("2", "B", "bo"), A, [A, B])).toBe(true);
    expect(inActiveFamily(trip("3", "B", "carl"), A, [A, B])).toBe(false);
  });
  it("never hides a vacation that fits no family of theirs", () => {
    const shared = trip("4", "other", "stranger");
    expect(inActiveFamily(shared, A, [A, B])).toBe(true);
    expect(inActiveFamily(shared, B, [A, B])).toBe(true);
  });
  it("shows everything without a family", () => {
    expect(inActiveFamily(trip("5", null), null, [])).toBe(true);
  });
});

describe("filterTripIds", () => {
  const trips = [trip("1", "A", "anna"), trip("2", "A", "anna", "bo"), trip("3", "B", "carl")];
  const ids = (personIds: string[], match: "any" | "all", familyId: string | null = "A") =>
    [...filterTripIds(trips, [A, B], { familyId, personIds, match })];
  it("combines the family with any or all of the people", () => {
    expect(ids([], "any")).toEqual(["1", "2"]);
    expect(ids(["anna", "bo"], "any")).toEqual(["1", "2"]);
    expect(ids(["anna", "bo"], "all")).toEqual(["2"]);
    expect(ids(["bo"], "any", "B")).toEqual(["2"]);
  });
  it("treats an unknown family as none", () => {
    expect(ids([], "any", "nope")).toEqual(["1", "2", "3"]);
  });
});
