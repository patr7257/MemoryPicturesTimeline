import { readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";

import nextConfig from "../../../../next.config";
import { FLIGHT_FILES } from "../../../lib/flight-files";
import { planFlight } from "../../../lib/flight-plan";
import { HOME, latLngToVec } from "../../../lib/globe-math";
import { onMap, routePath, routeView } from "./route-map";

describe("the drawn route", () => {
  const places = [
    { lat: 57.63, lng: 18.3 },
    { lat: 35.01, lng: 135.77 },
    { lat: -33.9, lng: 151.2 },
  ];

  it("shows both ends inside the picture, the middle of the route in its middle", () => {
    for (const to of places) {
      const plan = planFlight(to);
      const view = routeView(plan);
      const a = onMap(view, latLngToVec(HOME.lat, HOME.lng));
      const b = onMap(view, latLngToVec(to.lat, to.lng));
      for (const p of [a, b]) expect(Math.hypot(p.x, p.y)).toBeLessThan(0.7);
      expect(a.x + b.x).toBeCloseTo(0, 6);
      expect(a.y + b.y).toBeCloseTo(0, 6);
    }
  });
  it("keeps east on the right and north on top", () => {
    const view = routeView(planFlight(places[0]));
    const middle = onMap(view, latLngToVec(56, 15));
    expect(onMap(view, latLngToVec(56, 17)).x).toBeGreaterThan(middle.x);
    expect(onMap(view, latLngToVec(58, 15)).y).toBeGreaterThan(middle.y);
  });
  it("is a path of real numbers", () => {
    const d = routePath(routeView(planFlight(places[2])), planFlight(places[2]), 10);
    expect(d).toMatch(/^M[\d.]+ [\d.]+(L[\d.]+ [\d.]+){10}$/);
  });
});

describe("the flight stays out of the first load", () => {
  it("reaches three.js through dynamic imports only", () => {
    const here = (file: string) => readFileSync(new URL(file, import.meta.url), "utf8");
    for (const file of ["../FlightProvider.tsx", "./warm.ts", "./FlightShell.tsx", "./ProgressLine.tsx", "./assets.ts", "./globe-view.ts", "./route-map.ts"]) {
      const values = here(file).match(/^import (?!type).*$/gm) ?? [];
      expect(values.join("\n")).not.toMatch(/"three"|\/(stage|film|airliner|glsl|engine)"/);
    }
  });
  it("loads less than 4 MB of pictures, which browsers keep", async () => {
    const sizes = Object.values(FLIGHT_FILES).map((f) => statSync(new URL(`../../../../public${f}`, import.meta.url)).size);
    expect(sizes.reduce((a, b) => a + b, 0)).toBeLessThan(4_000_000);
    const rules = await nextConfig.headers!();
    const flight = rules.findIndex((r) => r.source === "/flight/:path*");
    expect(flight).toBeGreaterThan(rules.findIndex((r) => r.source.startsWith("/((?!")));
    expect(rules[flight].headers[0].value).toContain("immutable");
  });
});
