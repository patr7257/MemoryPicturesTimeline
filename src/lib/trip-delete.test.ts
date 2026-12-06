import { describe, expect, it } from "vitest";

import { keysSafeToDelete } from "./trip-delete";

const collected = [
  { photoId: "p1", keys: ["o1", "a1", "b1"] },
  { photoId: "p2", keys: ["o2", "a2", "b2"] },
];

describe("keysSafeToDelete", () => {
  it("returns every key when no photo survived", () => {
    expect(keysSafeToDelete(collected, new Set())).toEqual(["o1", "a1", "b1", "o2", "a2", "b2"]);
  });
  it("drops the three keys of a photo that survived the delete", () => {
    expect(keysSafeToDelete(collected, new Set(["p2"]))).toEqual(["o1", "a1", "b1"]);
  });
  it("returns nothing for nothing", () => {
    expect(keysSafeToDelete([], new Set())).toEqual([]);
    expect(keysSafeToDelete([], new Set(["p1"]))).toEqual([]);
  });
});
