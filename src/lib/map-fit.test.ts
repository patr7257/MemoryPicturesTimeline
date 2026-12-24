import { describe, expect, it } from "vitest";

import { flatMinZoom, globeFitZoom, globeMinZoom, panToFit } from "./map-fit";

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

describe("the zoom that fits the world", () => {
  it("spans the frame width when flat", () => {
    expect(flatMinZoom(512)).toBe(0);
    expect(flatMinZoom(1024)).toBe(1);
  });
  it("lets the globe shrink a little further than its fit", () => {
    expect(globeMinZoom(400)).toBeCloseTo(globeFitZoom(400) - 0.5);
  });
  it("never goes under what the map accepts, also without a size", () => {
    for (const zoom of [flatMinZoom, globeFitZoom, globeMinZoom]) expect(zoom(0)).toBe(-2);
  });
});
