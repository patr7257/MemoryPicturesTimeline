import { describe, expect, it, vi } from "vitest";

import { familyStorageViews, type FamilyStorageFacts } from "./family-storage";
import { GB, PLANS } from "./plans";

const facts = (id: string, plan: string, usedBytes: number): FamilyStorageFacts => ({
  id,
  plan,
  usedBytes,
  photos: 1,
  unmeasured: 0,
});

describe("familyStorageViews", () => {
  it("asks the loader for exactly the ids it was given", async () => {
    const load = vi.fn(async () => [facts("a", "free", GB), facts("b", "founder", 3 * GB)]);
    const out = await familyStorageViews(["a", "b"], load);
    expect(load).toHaveBeenCalledTimes(1);
    expect(load).toHaveBeenCalledWith(["a", "b"]);
    expect(out.a).toEqual({ usedBytes: GB, limitBytes: 2 * GB, fraction: 0.5, overLimit: false, full: false });
    expect(out.b).toEqual({
      usedBytes: 3 * GB,
      limitBytes: PLANS.max.storageBytes,
      fraction: (3 * GB) / (PLANS.max.storageBytes as number),
      overLimit: false,
      full: false,
    });
  });

  it("returns nothing for an empty list and never calls the loader", async () => {
    const load = vi.fn(async () => [facts("x", "free", 0)]);
    expect(await familyStorageViews([], load)).toEqual({});
    expect(load).not.toHaveBeenCalled();
  });

  it("never returns a family that was not asked for", async () => {
    const load = async () => [facts("a", "free", 0), facts("other", "free", 0)];
    const out = await familyStorageViews(["a"], load);
    expect(Object.keys(out)).toEqual(["a"]);
  });

  it("marks a family over its limit", async () => {
    const out = await familyStorageViews(["a"], async () => [facts("a", "free", 3 * GB)]);
    expect(out.a.overLimit).toBe(true);
  });
});
