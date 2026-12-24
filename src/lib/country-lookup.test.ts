import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { cachedLocate, countryKeyAt, countryKeyNear } from "./country-lookup";

describe("cachedLocate", () => {
  it("looks a rounded point up once, also when asked at the same time", async () => {
    const locate = vi.fn(async () => "208");
    const near = cachedLocate(locate);
    expect(await Promise.all([near(55.676, 12.568), near(55.6761, 12.5683), near(55.68, 12.57)])).toEqual(["208", "208", "208"]);
    expect(locate).toHaveBeenCalledTimes(1);
    expect(locate).toHaveBeenCalledWith(55.68, 12.57);
  });

  it("remembers that a point is in no country, but not a failure", async () => {
    const locate = vi.fn().mockRejectedValueOnce(new Error("no shapes")).mockResolvedValue(null);
    const near = cachedLocate(locate);
    await expect(near(0, 0)).rejects.toThrow("no shapes");
    expect(await near(0, 0)).toBeNull();
    expect(await near(0, 0)).toBeNull();
    expect(locate).toHaveBeenCalledTimes(2);
  });

  it("keeps a bounded number of points", async () => {
    const locate = vi.fn(async () => "208");
    const near = cachedLocate(locate, 2);
    for (const lat of [1, 2, 3, 3, 1]) await near(lat, 0);
    expect(locate).toHaveBeenCalledTimes(4);
  });

  it("answers as countryKeyAt does", async () => {
    for (const [lat, lng] of [[55.68, 12.57], [41.9, 12.5], [-16.5, 179.9], [30, -40]]) {
      expect(await countryKeyNear(lat, lng)).toBe(await countryKeyAt(lat, lng));
    }
  });
});
