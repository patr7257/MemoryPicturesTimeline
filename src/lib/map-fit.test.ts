import { describe, expect, it } from "vitest";

import { panToFit } from "./map-fit";

const map = { left: 0, top: 100, right: 300, bottom: 500 };

describe("panToFit", () => {
  it("leaves a popup that fits alone", () => {
    expect(panToFit({ left: 20, top: 120, right: 200, bottom: 400 }, map)).toBeNull();
  });
  it("pans just far enough on the side that sticks out", () => {
    expect(panToFit({ left: 20, top: 90, right: 200, bottom: 300 }, map)).toEqual([0, -18]);
    expect(panToFit({ left: 100, top: 300, right: 320, bottom: 520 }, map)).toEqual([28, 28]);
  });
  it("shows the top of a popup taller than the map", () => {
    expect(panToFit({ left: 20, top: 120, right: 200, bottom: 600 }, map)).toEqual([0, 12]);
  });
});
