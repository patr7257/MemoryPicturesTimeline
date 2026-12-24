import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// Without this, vitest runs the app's PostCSS setup, which it cannot load.
vi.mock("./passport.module.css", () => ({ default: {} }));

import { rankProgress, RANKS } from "../../lib/passport/ranks";
import { fixtureView } from "./fixture";
import { rankStops } from "./rank-line";
import { RanksTab } from "./RanksTab";

const at = (xp: number) => rankStops(RANKS, rankProgress(xp));
const html = (view = fixtureView(20)) => renderToStaticMarkup(createElement(RanksTab, { view }));

describe("rankStops", () => {
  it("fills the line up to the exact XP between two ranks", () => {
    // Wanderer from 3,000, Voyager from 5,000.
    expect(at(3500).map((s) => s.fill)).toEqual([1, 1, 1, 1, 0.25, 0, 0, 0, 0, 0]);
    expect(at(3500).map((s) => s.state)).toEqual([...Array(4).fill("reached"), "here", ...Array(5).fill("ahead")]);
  });

  it("starts empty and ends full", () => {
    expect(at(0).map((s) => s.fill)).toEqual(Array(10).fill(0));
    expect(at(0)[0].state).toBe("here");
    expect(at(99_999).map((s) => s.fill)).toEqual(Array(10).fill(1));
    expect(at(99_999)[9].state).toBe("here");
  });
});

describe("RanksTab", () => {
  it("lists the ranks from the first to the highest, with one current step", () => {
    const list = html().match(/<ol[\s\S]*?<\/ol>/)![0];
    const places = RANKS.map((r) => list.indexOf(`>${r.name}<`));
    expect(places.every((p) => p > 0)).toBe(true);
    expect(places).toEqual([...places].sort((a, b) => a - b));
    expect(list.match(/aria-current="step"/g)).toHaveLength(1);
    expect(list).toMatch(/aria-current="step"(?:(?!<li)[\s\S])*You are here(?:(?!<li)[\s\S])*Voyager/);
    // A line between two ranks, so one less than there are ranks.
    expect(list.match(/scaleX/g)).toHaveLength(RANKS.length - 1);
  });

  it("puts the ranks first, then this month, then the XP", () => {
    const heads = [...html().matchAll(/<h2[^>]*>([^<]*)</g)].map((m) => m[1]);
    expect(heads).toEqual(["The ten ranks", "This month", "How you earn XP"]);
  });

  it("names the owner of somebody else's passport and shows only what is known", () => {
    const text = html(fixtureView(20, { isOwn: false, name: "Inger", xpLines: null, challenges: null }));
    expect(text).toContain("Inger is here");
    expect([...text.matchAll(/<h2/g)]).toHaveLength(1);
  });
});
