import { describe, expect, it } from "vitest";

import { GB } from "./format-bytes";
import { bytesOf, usageOf } from "./usage-bar";

describe("usageOf", () => {
  it("is calm below 80%, warns from there, and is full at the limit", () => {
    expect(usageOf(79, 100).level).toBe("ok");
    expect(usageOf(80, 100).level).toBe("near");
    expect(usageOf(99.9, 100)).toEqual({ percent: 99, label: "99%", level: "near" });
    expect(usageOf(100, 100).level).toBe("full");
    expect(usageOf(130, 100)).toEqual({ percent: 100, label: "100%", level: "full" });
  });
  it("shows a little use as a little, and none as none", () => {
    expect(usageOf(1, 1000).label).toBe("under 1%");
    expect(usageOf(0, 1000).label).toBe("0%");
  });
});

describe("bytesOf", () => {
  it("names the unit once when it is the same", () => {
    expect(bytesOf(12 * GB, 50 * GB)).toBe("12 of 50 GB");
    expect(bytesOf(16 * 1024 ** 2, 50 * GB)).toBe("16 MB of 50 GB");
  });
});
