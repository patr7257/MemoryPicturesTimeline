import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("../../components/passport/stamps/wear.webp", () => ({ default: { src: "/wear.webp" } }));

import { FRAMES } from "../../components/passport/stamps/frames";
import { MOTIFS } from "../../components/passport/stamps/motifs";
import { STAMP_INKS } from "../../components/passport/stamps/StampArt";
import countries from "../country-catalog.json";
import { countryRegion, stampDesign } from "./stamp-catalog";
import catalog from "./stamp-catalog.json";
import { INKS, STYLES, TEMPLATES } from "../../../scripts/gen-stamp-catalog.mjs";

const designs = countries.map((c) => ({ key: c.key, name: c.name, ...stampDesign(c.key) }));

describe("stamp catalog", () => {
  it("has exactly the countries of the country catalog", () => {
    expect(catalog.map((c) => c.key)).toEqual(countries.map((c) => c.key));
  });

  it("gives no two countries the same frame and ink", () => {
    expect(new Set(designs.map((d) => `${d.frame}/${d.ink}`)).size).toBe(countries.length);
  });

  it("points only at frames, inks and motifs that exist, and draws every motif for someone", () => {
    for (const d of designs) {
      expect(d.frame, d.name).toBeLessThan(FRAMES.length * STYLES);
      expect(d.ink, d.name).toBeLessThan(STAMP_INKS.length);
      if (d.motif) expect(MOTIFS, d.name).toHaveProperty(d.motif);
    }
    expect(new Set(designs.flatMap((d) => d.motif ?? []))).toEqual(new Set(Object.keys(MOTIFS)));
  });

  it("agrees with the generator about frames and inks", () => {
    expect(FRAMES.map((f) => f.id)).toEqual(TEMPLATES.map((t) => t.id));
    expect(STAMP_INKS).toHaveLength(INKS);
  });

  it("has a silhouette for all but Tuvalu, and it stays small", () => {
    expect(designs.filter((d) => !d.shape).map((d) => d.name)).toEqual(["Tuvalu"]);
    for (const d of designs) expect((d.shape ?? "").length, d.name).toBeLessThan(8000);
  });

  it("knows codes and regions, also where the dataset does not", () => {
    expect(stampDesign("208")).toMatchObject({ code2: "DK", code3: "DNK", motif: "lighthouse" });
    expect(stampDesign("kosovo")).toMatchObject({ code2: "XK", code3: "XKX" });
    expect(stampDesign("n-cyprus")).toMatchObject({ code2: null, code3: null });
    expect(countryRegion("208")).toBe("Northern Europe");
    expect(countryRegion("nowhere")).toBeNull();
    expect(new Set(countries.map((c) => countryRegion(c.key))).size).toBe(25);
  });

  it("throws for an unknown key in a test and falls back to a plain stamp in production", () => {
    expect(() => stampDesign("nowhere")).toThrow(/nowhere/);
    vi.stubEnv("NODE_ENV", "production");
    expect(stampDesign("nowhere")).toMatchObject({ motif: null, shape: null, code2: null });
    vi.unstubAllEnvs();
  });
});
