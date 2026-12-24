import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("./wear.webp", () => ({ default: { src: "/wear.webp" } }));

import countries from "../../../lib/country-catalog.json";
import { stampDesign } from "../../../lib/passport/stamp-catalog";
import type { Stamp } from "@/lib/passport/types";
import { FRAMES, RETURN_FRAMES } from "./frames";
import { fitPlace, fitText, ordinal, printedDate, sameName, spokenDate, textWidth } from "./lettering";
import { StampArt, stampLabel } from "./StampArt";

const stamp = (over: Partial<Stamp> = {}): Stamp => ({
  id: "trip:208",
  countryKey: "208",
  countryName: "Denmark",
  date: { kind: "day", date: "1998-07-04" },
  place: "Skagen",
  visit: 1,
  variant: 12345,
  trip: { id: "trip", title: "Summer", startDate: "1998-07-04", endDate: null },
  ...over,
});
const draw = (s: Stamp) => renderToStaticMarkup(createElement(StampArt, { stamp: s, design: stampDesign(s.countryKey) }));

describe("lettering", () => {
  it("measures accents as their letter and unknown letters as wide", () => {
    expect(textWidth("É", "sans")).toBe(textWidth("E", "sans"));
    expect(textWidth("Å", "hand")).toBe(textWidth("A", "hand"));
    expect(textWidth("東", "sans")).toBeGreaterThan(textWidth("E", "sans"));
  });

  it("shrinks one line and breaks a long name when that prints larger", () => {
    const one = fitText("SAINT VINCENT AND THE GRENADINES", "sans", { width: 130, size: 22 });
    const more = fitText("SAINT VINCENT AND THE GRENADINES", "sans", { width: 130, size: 22, lines: 3, height: 34 });
    expect(one.lines).toHaveLength(1);
    expect(more.lines.length).toBeGreaterThan(1);
    expect(more.size).toBeGreaterThan(one.size);
    for (const line of more.lines) expect(textWidth(line, "sans") * more.size).toBeLessThanOrEqual(130.01);
    expect(fitText("CUBA", "sans", { width: 130, size: 22, lines: 3, height: 34 })).toEqual({ lines: ["CUBA"], size: 22 });
  });

  it("shortens a place at the comma first, then at the end", () => {
    const box = { width: 90, size: 14 };
    expect(fitPlace("SKAGEN, NORDJYLLAND, DENMARK", "sans", box, 10).lines).toEqual(["SKAGEN"]);
    const cut = fitPlace("LLANFAIRPWLLGWYNGYLL", "sans", box, 10);
    expect(cut.lines[0]).toMatch(/^LLANF.*\.\.\.$/);
    expect(cut.size).toBeGreaterThanOrEqual(10);
  });

  it("prints and says dates", () => {
    const day = { kind: "day", date: "1998-07-04" } as const;
    expect(printedDate(day, "short")).toBe("04 JUL 1998");
    expect(printedDate(day, "dots")).toBe("04.07.1998");
    expect(printedDate(day, "month-first")).toBe("JUL 04 1998");
    expect(printedDate({ kind: "year", year: 1987 }, "iso")).toBe("1987");
    expect(printedDate({ kind: "none" }, "iso")).toBe("UNDATED");
    expect(spokenDate(day)).toBe("4 July 1998");
    expect(spokenDate({ kind: "none" })).toBeNull();
  });

  it("counts visits and compares names", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 112].map(ordinal)).toEqual(["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "112th"]);
    expect(sameName("Perú", "Peru")).toBe(true);
    expect(sameName("Danmark", "Denmark")).toBe(false);
  });
});

describe("StampArt", () => {
  it("has a readable name", () => {
    expect(stampLabel(stamp())).toBe("Denmark, 4 July 1998");
    expect(stampLabel(stamp({ visit: 2 }))).toBe("Denmark, 2nd visit, 4 July 1998");
    expect(stampLabel(stamp({ date: { kind: "none" }, trip: null }))).toBe("Denmark");
    expect(draw(stamp())).toContain('role="img" aria-label="Denmark, 4 July 1998"');
  });

  it("draws the same stamp every time", () => {
    expect(draw(stamp())).toBe(draw(stamp()));
  });

  it("prints a full stamp first and a Back in stamp in another ink after that", () => {
    const first = draw(stamp());
    const again = draw(stamp({ visit: 2 }));
    expect(first).toContain("DANMARK");
    expect(first).not.toContain("BACK IN");
    expect(again).toContain("BACK IN");
    expect(again).toContain("2nd");
    expect(again.match(/color:(#\w+)/)?.[1]).not.toBe(first.match(/color:(#\w+)/)?.[1]);
  });

  // Some thousand drawings: more than the usual five seconds on a busy machine.
  it("draws every country, dated, by year, undated and as a return, inside the smallest readable size", { timeout: 60_000 }, () => {
    const small: string[] = [];
    for (const c of countries) {
      const base = { id: `trip:${c.key}`, countryKey: c.key, countryName: c.name };
      for (const s of [
        stamp(base),
        stamp({ ...base, place: null }),
        stamp({ ...base, date: { kind: "year", year: 1987 }, place: null, trip: null }),
        stamp({ ...base, date: { kind: "none" }, place: null, trip: null }),
        ...RETURN_FRAMES.map((_, i) => stamp({ ...base, visit: 2, variant: i, place: "Nørre Vorupør, Thy" })),
      ]) {
        const svg = draw(s);
        expect(svg, c.name).not.toMatch(/NaN|undefined|Infinity/);
        for (const [, size] of svg.matchAll(/font-size="([\d.]+)"|font-size:([\d.]+)/g)) if (Number(size) < 7.5) small.push(`${c.name} ${size}`);
      }
    }
    expect(small).toEqual([]);
  });

  it("escapes what a member typed as the place", () => {
    expect(draw(stamp({ place: "<script>" }))).not.toContain("<script>");
  });

  it("keeps every slot inside the 200 by 200 box", () => {
    for (const f of [...FRAMES, ...RETURN_FRAMES]) {
      for (const slot of [f.name, f.place, f.date, f.art]) {
        if ("arc" in slot && slot.arc) continue;
        expect(slot.x - slot.w / 2, f.id).toBeGreaterThanOrEqual(8);
        expect(slot.x + slot.w / 2, f.id).toBeLessThanOrEqual(192);
      }
    }
  });
});
