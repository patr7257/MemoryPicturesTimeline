import { describe, expect, it } from "vitest";

import {
  CLOUD_BASE,
  CLOUD_TOP,
  QUALITY,
  cameraRig,
  departureHour,
  flightSeconds,
  goesThroughNight,
  localHour,
  nextPace,
  planFlight,
  planeHeight,
  progressAt,
  routeShare,
  startLevel,
  sunHeight,
  sunSpot,
  throughKeys,
  type Pace,
} from "./flight-plan";
import { HOME } from "./globe-math";

const PLACES = {
  gotland: { lat: 57.63, lng: 18.3 },
  rome: { lat: 41.89, lng: 12.49 },
  newYork: { lat: 40.71, lng: -74 },
  japan: { lat: 35.01, lng: 135.77 },
  chatham: { lat: -44, lng: -176.5 },
};
const PLANS = Object.values(PLACES).map((to) => planFlight(to));
const steps = (plan: { seconds: number }, n = 200) => Array.from({ length: n + 1 }, (_, i) => (plan.seconds * i) / n);

describe("flightSeconds", () => {
  it("runs from 5 seconds next door to 10 at the far side of the world", () => {
    expect(flightSeconds(0)).toBe(5);
    expect(flightSeconds(Math.PI)).toBeCloseTo(10, 10);
    expect(planFlight(PLACES.gotland).seconds).toBeLessThan(5.5);
    expect(planFlight(PLACES.chatham).seconds).toBeGreaterThan(9.5);
  });
  it("always grows, without a jump, and never leaves the range", () => {
    for (let i = 1; i <= 100; i++) {
      const step = flightSeconds((Math.PI * i) / 100) - flightSeconds((Math.PI * (i - 1)) / 100);
      expect(step).toBeGreaterThan(0);
      expect(step).toBeLessThan(0.15);
    }
    expect(flightSeconds(-1)).toBe(5);
    expect(flightSeconds(99)).toBeCloseTo(10, 10);
    expect(flightSeconds(Number.NaN)).toBe(5);
  });
});

describe("the plan", () => {
  it("keeps its moments in order, however short the flight", () => {
    for (const p of PLANS) {
      expect(p.dive).toBeLessThan(p.open);
      expect(p.open).toBeLessThan(p.hold);
      expect(p.hold).toBeLessThan(p.haze);
      expect(p.haze).toBeLessThan(p.seconds);
      // Time for the server to answer before the descent.
      expect(p.hold - p.open).toBeGreaterThan(0.9);
    }
  });
  it("knows the real distance", () => {
    expect(planFlight(PLACES.rome).km).toBeGreaterThan(1500);
    expect(planFlight(PLACES.rome).km).toBeLessThan(1560);
    expect(planFlight(PLACES.newYork).km).toBeGreaterThan(6100);
    expect(planFlight(PLACES.newYork).km).toBeLessThan(6250);
  });
  it("flies the whole route, forwards only", () => {
    for (const p of PLANS) {
      const shares = steps(p).map((t) => routeShare(p, t));
      expect(shares[0]).toBe(0);
      expect(shares.at(-1)).toBe(1);
      for (let i = 1; i < shares.length; i++) expect(shares[i]).toBeGreaterThanOrEqual(shares[i - 1]);
    }
  });
  it("starts and ends inside the clouds and flies above them in between", () => {
    for (const p of PLANS) {
      for (const t of [0, p.seconds]) {
        expect(planeHeight(p, t)).toBeGreaterThan(CLOUD_BASE);
        expect(planeHeight(p, t)).toBeLessThan(CLOUD_TOP);
      }
      expect(planeHeight(p, (p.dive + p.hold) / 2 + 0.3)).toBeGreaterThan(CLOUD_TOP * 1.3);
    }
  });
});

describe("the sun", () => {
  it("stands over Greenwich at noon and moves west", () => {
    expect(sunSpot(12).lng).toBeCloseTo(0, 10);
    expect(sunSpot(18).lng).toBeCloseTo(-90, 10);
    expect(sunSpot(6).lng).toBeCloseTo(90, 10);
  });
  it("tells the time by the longitude", () => {
    expect(localHour(0, 12)).toBe(12);
    expect(localHour(90, 21)).toBe(3);
    expect(localHour(-90, 3)).toBe(21);
  });
  it("lets every flight leave by daylight and land by day where that is possible", () => {
    for (const p of PLANS) expect(sunHeight(HOME, p.departUtc)).toBeGreaterThan(10);
    for (const to of [PLACES.gotland, PLACES.rome, PLACES.newYork, PLACES.japan]) {
      const p = planFlight(to);
      const end = sunHeight(to, p.departUtc + p.hours);
      expect(end).toBeGreaterThan(0);
      expect(end).toBeLessThan(20);
      expect(departureHour(p.from, p.to, p.hours)).toBe(p.departUtc);
    }
  });
  it("sends the flight to Japan through the night, the one to New York never", () => {
    expect(goesThroughNight(planFlight(PLACES.japan))).toBe(true);
    expect(goesThroughNight(planFlight(PLACES.newYork))).toBe(false);
    expect(goesThroughNight(planFlight(PLACES.rome))).toBe(false);
  });
});

describe("the camera", () => {
  it("goes through its keys without overshooting them", () => {
    const keys = [
      [0, 1],
      [1, 3],
      [2, 3.2],
      [4, 0],
    ];
    for (const [t, v] of keys) expect(throughKeys(keys, t, 1)).toBeCloseTo(v, 10);
    for (let t = -1; t <= 5; t += 0.05) {
      const v = throughKeys(keys, t, 1);
      expect(v).toBeGreaterThanOrEqual(-1e-9);
      expect(v).toBeLessThanOrEqual(3.2 + 1e-9);
    }
  });
  it("has weight: it never jumps and stays clear of the plane", () => {
    for (const p of PLANS) {
      const rigs = steps(p, 600).map((t) => cameraRig(p, t));
      for (let i = 1; i < rigs.length; i++) {
        expect(Math.abs(rigs[i].around - rigs[i - 1].around)).toBeLessThan(2);
        expect(rigs[i].away).toBeGreaterThan(1);
      }
      // Behind the wing at first, at its side in the middle.
      expect(rigs[0].around).toBeGreaterThan(140);
      expect(Math.min(...rigs.map((r) => r.around))).toBeLessThan(105);
    }
  });
});

describe("progressAt", () => {
  const plan = planFlight(PLACES.rome);
  it("counts the kilometres down to nothing", () => {
    const all = steps(plan).map((t) => progressAt(plan, t, 12));
    expect(all[0].kmLeft).toBe(Math.round(plan.km));
    expect(all.at(-1)!.kmLeft).toBe(0);
    for (let i = 1; i < all.length; i++) expect(all[i].kmLeft).toBeLessThanOrEqual(all[i - 1].kmLeft);
  });
  it("is on the ground at both ends and at 11 km in between", () => {
    expect(progressAt(plan, 0, 12).metres).toBe(0);
    expect(progressAt(plan, plan.seconds, 12).metres).toBe(0);
    const middle = steps(plan).find((t) => routeShare(plan, t) >= 0.5)!;
    expect(progressAt(plan, middle, 12).metres).toBe(11000);
  });
  it("writes a clock in steps of five minutes, midnight included", () => {
    for (const p of PLANS) {
      for (const t of steps(p, 60)) {
        for (const lng of [-180, -74, 0, 12, 179]) expect(progressAt(p, t, lng).clock).toMatch(/^([01]\d|2[0-3]):[0-5][05]$/);
      }
    }
  });
});

describe("the quality", () => {
  const run = (from: Pace, ms: number, frames: number) => {
    let pace = from;
    for (let i = 0; i < frames; i++) pace = nextPace(pace, ms);
    return pace;
  };
  const start: Pace = { level: 0, slow: 0, tooSlow: false };

  it("stays where it is at 60 frames a second and after one long frame", () => {
    expect(run(start, 16.7, 600).level).toBe(0);
    expect(nextPace(start, 900)).toEqual(start);
    expect(run(nextPace(start, 60), 16.7, 60).level).toBe(0);
  });
  it("goes down a step in a run of slow frames, and gives up only at the bottom", () => {
    expect(run(start, 30, 9).level).toBe(1);
    const bottom = run(start, 30, 9 * (QUALITY.length - 1));
    expect(bottom).toEqual({ level: QUALITY.length - 1, slow: 0, tooSlow: false });
    expect(run(bottom, 16.7, 200).tooSlow).toBe(false);
    expect(run(bottom, 70, 40).tooSlow).toBe(true);
  });
  it("asks for less with every step", () => {
    for (let i = 1; i < QUALITY.length; i++) {
      const cost = (q: (typeof QUALITY)[number]) => q.pixels * q.pixels * (1 + q.clouds * q.clouds * q.steps);
      expect(cost(QUALITY[i])).toBeLessThan(cost(QUALITY[i - 1]));
    }
  });
  it("never starts a phone or a small machine at the top", () => {
    expect(startLevel({ coarse: false })).toBe(0);
    expect(startLevel({ coarse: true })).toBe(1);
    expect(startLevel({ coarse: false, memoryGb: 2 })).toBe(2);
  });
});
