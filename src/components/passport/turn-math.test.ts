import { describe, expect, it } from "vitest";

import {
  bendAngles,
  cameraX,
  completesTurn,
  dragProgress,
  leafWindow,
  planTurn,
  restPose,
  showsFront,
  stripFronts,
  STRIPS,
  turnLeaves,
} from "./turn-math";

describe("planTurn", () => {
  it("uses the same leaf forward and back", () => {
    expect(planTurn(3, 4)).toEqual({ to: 4, dir: 1, front: 3, back: 3, bends: true });
    expect(planTurn(4, 3)).toEqual({ to: 3, dir: -1, front: 3, back: 3, bends: true });
  });

  it("turns a jump as one sheet and leaves the pages between out", () => {
    const turn = planTurn(2, 9);
    expect(turn).toMatchObject({ dir: 1, front: 2, back: 8 });
    expect(turnLeaves(turn, 20)).toEqual([1, 2, 8, 9]);
  });

  it("does not bend the cover", () => {
    expect(planTurn(0, 1).bends).toBe(false);
    expect(planTurn(5, 0).bends).toBe(false);
  });

  it("stays inside the book", () => {
    expect(turnLeaves(planTurn(0, 1), 2)).toEqual([0, 1]);
    expect(leafWindow(0, 20)).toEqual([0, 1, 2]);
    expect(leafWindow(10, 20)).toEqual([7, 8, 9, 10, 11, 12]);
    expect(leafWindow(19, 20)).toEqual([16, 17, 18, 19]);
  });

  it("has everything ready for the next turn in both directions", () => {
    const ready = leafWindow(10, 20);
    for (const to of [9, 11]) {
      for (const leaf of turnLeaves(planTurn(10, to), 20)) expect(ready).toContain(leaf);
    }
  });
});

describe("poses", () => {
  it("lays turned leaves left and the others right, the open ones on top", () => {
    expect(restPose(3, 4)).toEqual({ angle: -180, z: -0, visible: true });
    expect(restPose(4, 4)).toEqual({ angle: 0, z: -0, visible: true });
    expect(restPose(5, 4)).toEqual({ angle: 0, z: -0.5, visible: true });
    expect(restPose(6, 4).visible).toBe(false);
  });

  it("starts flat right and ends flat left", () => {
    const flat = (p: number) => {
      const { root, step } = bendAngles(p);
      return [root, root + step * (STRIPS - 1)];
    };
    flat(0).forEach((a) => expect(a).toBeCloseTo(0));
    flat(1).forEach((a) => expect(a).toBeCloseTo(-180));
    // Halfway the free edge runs ahead of the spine.
    const [spine, edge] = flat(0.5);
    expect(edge).toBeLessThan(spine);
  });

  it("moves the camera only on a wide screen, and only for the cover", () => {
    expect([0, 1, 5].map((s) => cameraX(s, false, 346))).toEqual([-173, -173, -173]);
    expect([0, 1, 5].map((s) => cameraX(s, true, 346))).toEqual([-173, 0, 0]);
  });
});

describe("which side is seen", () => {
  it("is the front before the turn and the back after it", () => {
    expect(stripFronts(0, 57, 173)).toEqual(Array(STRIPS).fill(true));
    expect(stripFronts(1, 57, 173)).toEqual(Array(STRIPS).fill(false));
  });

  it("depends on where the piece stands: upright, it shows the side towards the eye", () => {
    expect(showsFront(-90, 0, 0, 173)).toBe(false);
    expect(showsFront(-90, 300, 0, 173)).toBe(true);
    // A little past upright, but still seen from the front.
    expect(showsFront(-92, 300, 0, 0)).toBe(true);
  });

  it("changes over from the free edge to the spine without going back", () => {
    let before = STRIPS;
    for (let p = 0; p <= 1; p += 0.01) {
      const fronts = stripFronts(p, 57, 173);
      const count = fronts.filter(Boolean).length;
      expect(fronts.slice(0, count).every(Boolean)).toBe(true);
      expect(count).toBeLessThanOrEqual(before);
      before = count;
    }
    expect(before).toBe(0);
  });
});

describe("dragging", () => {
  it("follows the finger in the direction of the turn", () => {
    expect(dragProgress(-100, 1, 200)).toBe(0.5);
    expect(dragProgress(100, 1, 200)).toBe(0);
    expect(dragProgress(100, -1, 200)).toBe(0.5);
    expect(dragProgress(-900, 1, 200)).toBe(1);
  });

  it("turns past the middle or with a flick", () => {
    expect(completesTurn(0.5, 0)).toBe(true);
    expect(completesTurn(0.2, 0)).toBe(false);
    expect(completesTurn(0.2, 0.6)).toBe(true);
    expect(completesTurn(0.2, -0.6)).toBe(false);
    expect(completesTurn(0.01, 2)).toBe(false);
  });
});
