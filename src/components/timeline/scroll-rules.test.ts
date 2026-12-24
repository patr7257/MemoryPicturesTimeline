import { describe, expect, it } from "vitest";

import {
  isDrag,
  pageStop,
  releaseSpeed,
  restStop,
  WHEEL_GESTURE_GAP_MS,
  wheelAction,
  type Strip,
  type WheelInput,
} from "./scroll-rules";

// A wheel event with nothing before it (a fresh gesture) over a strip that
// can scroll both ways.
function input(over: Partial<WheelInput> = {}): WheelInput {
  return {
    axis: "x",
    deltaX: 0,
    deltaY: 100,
    shiftKey: false,
    ctrlKey: false,
    sincePrevious: Number.POSITIVE_INFINITY,
    previousWasMine: false,
    canScrollBack: true,
    canScrollForward: true,
    ...over,
  };
}

const recent = WHEEL_GESTURE_GAP_MS - 1;

describe("wheelAction on a sideways strip", () => {
  it("takes a vertical wheel that starts over the strip", () => {
    expect(wheelAction(input())).toBe("strip");
  });

  it("keeps taking a gesture it already handled", () => {
    expect(wheelAction(input({ sincePrevious: 16, previousWasMine: true }))).toBe("strip");
  });

  it("leaves a vertical wheel to the page when the gesture started elsewhere", () => {
    expect(wheelAction(input({ sincePrevious: recent, previousWasMine: false }))).toBe("pass");
  });

  it("treats a wheel after a pause as a new gesture", () => {
    expect(
      wheelAction(input({ sincePrevious: WHEEL_GESTURE_GAP_MS, previousWasMine: false })),
    ).toBe("strip");
  });

  it("always takes Shift plus wheel, even mid page scroll", () => {
    expect(wheelAction(input({ shiftKey: true, sincePrevious: recent }))).toBe("strip");
  });

  it("lets a horizontal wheel scroll the strip natively, even mid page scroll", () => {
    expect(wheelAction(input({ deltaX: 40, deltaY: 5, sincePrevious: recent }))).toBe("native");
  });

  it("gives the wheel back to the page at either end", () => {
    expect(wheelAction(input({ deltaY: -100, canScrollBack: false }))).toBe("pass");
    expect(wheelAction(input({ deltaY: 100, canScrollForward: false }))).toBe("pass");
  });

  it("never takes Ctrl plus wheel (zoom)", () => {
    expect(wheelAction(input({ ctrlKey: true }))).toBe("pass");
  });
});

describe("wheelAction on the vertical year rail", () => {
  const rail = (over: Partial<WheelInput> = {}) => input({ axis: "y", ...over });

  it("scrolls the rail natively when the gesture starts over it", () => {
    expect(wheelAction(rail())).toBe("native");
    expect(wheelAction(rail({ sincePrevious: 16, previousWasMine: true }))).toBe("native");
  });

  it("chains to the page natively at its ends, as before", () => {
    expect(wheelAction(rail({ canScrollForward: false }))).toBe("native");
  });

  it("scrolls the page instead when a page scroll passes over the rail", () => {
    expect(wheelAction(rail({ sincePrevious: recent }))).toBe("page");
  });

  it("leaves a passing page scroll alone where the rail could not scroll anyway", () => {
    expect(wheelAction(rail({ sincePrevious: recent, canScrollForward: false }))).toBe("pass");
  });

  it("leaves sideways wheels and Ctrl plus wheel to the page", () => {
    expect(wheelAction(rail({ deltaX: 40, deltaY: 0 }))).toBe("pass");
    expect(wheelAction(rail({ ctrlKey: true }))).toBe("pass");
  });
});

// Ten cards of 100 with a gap of 10, in a strip that shows 350.
const cards = Array.from({ length: 10 }, (_, i) => ({ start: i * 110, end: i * 110 + 100 }));
const strip = (pos: number): Strip => ({ pos, size: 350, max: 1090 - 350, cards });

describe("a press on the strip", () => {
  it("is a click until it has moved a few pixels, either way", () => {
    expect(isDrag(0)).toBe(false);
    expect(isDrag(-4)).toBe(false);
    expect(isDrag(5)).toBe(true);
    expect(isDrag(-5)).toBe(true);
  });
});

describe("pageStop", () => {
  it("puts the first card that did not fit at the left edge", () => {
    expect(pageStop(strip(0), 1)).toBe(330);
    expect(pageStop(strip(330), 1)).toBe(660);
  });

  it("stops at the ends and stays there", () => {
    expect(pageStop(strip(660), 1)).toBe(740);
    expect(pageStop(strip(740), 1)).toBe(740);
    expect(pageStop(strip(0), -1)).toBe(0);
  });

  it("goes back by whole cards, also from the middle of one", () => {
    expect(pageStop(strip(660), -1)).toBe(330);
    // 660 to 760 is cut at 740: it becomes the last whole one.
    expect(pageStop(strip(740), -1)).toBe(440);
    expect(pageStop(strip(110), -1)).toBe(0);
  });

  it("always moves, also past a card wider than the strip", () => {
    const wide: Strip = { pos: 110, size: 350, max: 1000, cards: [{ start: 0, end: 100 }, { start: 110, end: 900 }, { start: 910, end: 1350 }] };
    expect(pageStop(wide, 1)).toBe(910);
    expect(pageStop({ ...wide, pos: 910 }, -1)).toBe(110);
  });

  it("does nothing where everything fits", () => {
    const small: Strip = { pos: 0, size: 350, max: 0, cards: cards.slice(0, 3) };
    expect(pageStop(small, 1)).toBe(0);
    expect(pageStop(small, -1)).toBe(0);
  });
});

describe("letting go of a dragged strip", () => {
  it("rests at the nearest card when it was held still", () => {
    expect(restStop(strip(150), 0)).toBe(110);
    expect(restStop(strip(170), 0)).toBe(220);
  });

  it("glides on in the direction of the drag", () => {
    expect(restStop(strip(150), 1)).toBe(330);
    expect(restStop(strip(400), -1)).toBe(220);
  });

  it("never passes an end", () => {
    expect(restStop(strip(700), 5)).toBe(740);
    expect(restStop(strip(50), -5)).toBe(0);
  });

  it("takes the speed from the last moments only", () => {
    const samples = [
      { time: 0, pos: 0 },
      { time: 500, pos: 100 },
      { time: 550, pos: 150 },
    ];
    expect(releaseSpeed(samples, 555)).toBe(1);
    expect(releaseSpeed(samples, 700)).toBe(0);
    expect(releaseSpeed([], 0)).toBe(0);
    expect(releaseSpeed([{ time: 1, pos: 5 }], 1)).toBe(0);
  });
});
