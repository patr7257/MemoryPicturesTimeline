import { describe, expect, it } from "vitest";

import { isZoomed, swipeStep, turnsCard, type CardClick } from "./photo-gesture";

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

describe("turnsCard", () => {
  const click = (over: Partial<CardClick> = {}): CardClick => ({
    press: at(100, 100),
    at: at(102, 99),
    onControl: false,
    busy: false,
    selecting: false,
    clicks: 1,
    ...over,
  });

  it("turns with a click or a tap on the free paper", () => {
    expect(turnsCard(click())).toBe(true);
    // A tap reports 1, some assistive clicks 0.
    expect(turnsCard(click({ clicks: 0 }))).toBe(true);
  });
  it("leaves a click on a button, a link or a field to that control", () => {
    expect(turnsCard(click({ onControl: true }))).toBe(false);
  });
  it("does nothing while something is being edited", () => {
    expect(turnsCard(click({ busy: true }))).toBe(false);
  });
  it("does nothing when the press closed an editor or a dialog, or began elsewhere", () => {
    expect(turnsCard(click({ press: null }))).toBe(false);
  });
  it("does nothing after a drag, a swipe or a selection", () => {
    expect(turnsCard(click({ at: at(100, 107) }))).toBe(false);
    expect(turnsCard(click({ at: at(20, 100) }))).toBe(false);
    expect(turnsCard(click({ selecting: true }))).toBe(false);
  });
  it("ignores the second click of a double click on the photo", () => {
    expect(turnsCard(click({ clicks: 2 }))).toBe(false);
  });
});
