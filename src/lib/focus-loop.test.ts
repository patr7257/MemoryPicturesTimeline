import { expect, it } from "vitest";

import { nextStop } from "./focus-loop";

it("walks the controls and wraps at both ends", () => {
  expect(nextStop(3, 0, false)).toBe(1);
  expect(nextStop(3, 2, false)).toBe(0);
  expect(nextStop(3, 0, true)).toBe(2);
});

it("enters at the near end, and has nowhere to go without controls", () => {
  expect(nextStop(3, -1, false)).toBe(0);
  expect(nextStop(3, -1, true)).toBe(2);
  expect(nextStop(0, -1, false)).toBe(-1);
});
