import { describe, expect, it } from "vitest";

import { isZoomed, swipeStep } from "./photo-gesture";

const at = (x: number, y: number) => ({ x, y });

describe("swipeStep", () => {
  it("goes on with a swipe to the left and back with one to the right", () => {
    expect(swipeStep(at(200, 100), at(120, 110), 1)).toBe(1);
    expect(swipeStep(at(120, 100), at(200, 90), undefined)).toBe(-1);
  });
  it("ignores a short or mostly vertical movement", () => {
    expect(swipeStep(at(200, 100), at(150, 100), 1)).toBe(0);
    expect(swipeStep(at(200, 100), at(120, 170), 1)).toBe(0);
  });
  it("ignores a pan around a zoomed-in photo", () => {
    expect(swipeStep(at(200, 100), at(50, 100), 2)).toBe(0);
    expect(isZoomed(1)).toBe(false);
    expect(isZoomed(1.2)).toBe(true);
  });
});
