import { describe, expect, it } from "vitest";

import { moveInList, typeAhead } from "./pick-list";

describe("moveInList", () => {
  it("moves one row and stops at the ends", () => {
    expect(moveInList("ArrowDown", 0, 3)).toBe(1);
    expect(moveInList("ArrowDown", 2, 3)).toBe(2);
    expect(moveInList("ArrowUp", 2, 3)).toBe(1);
    expect(moveInList("ArrowUp", 0, 3)).toBe(0);
  });

  it("jumps with Home and End", () => {
    expect(moveInList("Home", 2, 3)).toBe(0);
    expect(moveInList("End", 0, 3)).toBe(2);
  });

  it("leaves other keys and an empty list alone", () => {
    expect(moveInList("Enter", 1, 3)).toBeNull();
    expect(moveInList("Escape", 1, 3)).toBeNull();
    expect(moveInList("ArrowDown", 0, 0)).toBeNull();
  });
});

describe("typeAhead", () => {
  const labels = ["Newest first", "Oldest first", "Most photos", "Name"];

  it("finds the next label with that letter, whatever its case", () => {
    expect(typeAhead("o", 0, labels)).toBe(1);
    expect(typeAhead("M", 0, labels)).toBe(2);
  });

  it("goes round, so the same key steps through the matches", () => {
    expect(typeAhead("n", 0, labels)).toBe(3);
    expect(typeAhead("n", 3, labels)).toBe(0);
  });

  it("stays put on the only match and answers null without one", () => {
    expect(typeAhead("m", 2, labels)).toBe(2);
    expect(typeAhead("x", 0, labels)).toBeNull();
    expect(typeAhead("x", 0, [])).toBeNull();
  });
});
