import { describe, expect, it } from "vitest";

import { parseFromTv } from "./sender";

describe("parseFromTv", () => {
  it("reads a JSON string or an object", () => {
    const error = { v: 1, type: "error", code: "not_found" };
    expect(parseFromTv(JSON.stringify(error))).toEqual(error);
    expect(parseFromTv(error)).toEqual(error);
  });
  it("drops anything else", () => {
    for (const raw of ["nope", null, 3, { v: 2, type: "error", code: "x" }, { v: 1, type: "state" }]) {
      expect(parseFromTv(raw)).toBeNull();
    }
  });
});
