import { describe, expect, it } from "vitest";

import { GB } from "./plans";
import { finalizeLimitStep, isFull, isOverLimit, STORAGE_FULL, uploadAllowed } from "./quota";

describe("uploadAllowed", () => {
  it("allows when there are no facts (unplaced vacation or sort later)", () => {
    expect(uploadAllowed(null, 10 * GB)).toBe(true);
  });
  it("allows a plan without a limit whatever the usage", () => {
    expect(uploadAllowed({ planId: "founder", usedBytes: 9999 * GB }, 10 * GB)).toBe(true);
  });
  it("refuses free at the limit minus 1 byte plus 2 bytes", () => {
    expect(uploadAllowed({ planId: "free", usedBytes: 2 * GB - 1 }, 2)).toBe(false);
  });
  it("allows free when the upload lands exactly on the limit", () => {
    expect(uploadAllowed({ planId: "free", usedBytes: 2 * GB - 5 }, 5)).toBe(true);
  });
  it("reads an unknown plan id as free", () => {
    expect(uploadAllowed({ planId: "nonsense", usedBytes: 2 * GB }, 1)).toBe(false);
  });
});

describe("isOverLimit", () => {
  it("is true one byte past the free limit and false at it", () => {
    expect(isOverLimit("free", 2 * GB + 1)).toBe(true);
    expect(isOverLimit("free", 2 * GB)).toBe(false);
  });
  it("is never true without a limit", () => {
    expect(isOverLimit("founder", Number.MAX_SAFE_INTEGER)).toBe(false);
  });
});

describe("isFull", () => {
  it("is false one byte under the limit, true at it and above it", () => {
    expect(isFull("free", 2 * GB - 1)).toBe(false);
    expect(isFull("free", 2 * GB)).toBe(true);
    expect(isFull("free", 2 * GB + 1)).toBe(true);
  });
  it("is never true for a plan without a limit", () => {
    expect(isFull("founder", Number.MAX_SAFE_INTEGER)).toBe(false);
  });
});

describe("finalizeLimitStep", () => {
  it("continues when the upload is allowed", () => {
    expect(finalizeLimitStep({ allowed: true, rowExists: false })).toBe("continue");
  });
  it("returns the existing row when a concurrent request stored the photo", () => {
    expect(finalizeLimitStep({ allowed: false, rowExists: true })).toBe("return-existing");
  });
  it("refuses only when no row exists", () => {
    expect(finalizeLimitStep({ allowed: false, rowExists: false })).toBe("refuse");
  });
});

describe("STORAGE_FULL", () => {
  it("has no em or en dash", () => {
    expect(STORAGE_FULL).not.toContain(String.fromCharCode(8211));
    expect(STORAGE_FULL).not.toContain(String.fromCharCode(8212));
  });
});
