#!/usr/bin/env node
// Builds what the passport stamps are drawn from:
//   src/lib/passport/stamp-catalog.json      one entry per country in country-catalog.json
//   src/lib/passport/stamp-shapes.json       country key to silhouette, an SVG path in a 100 by 100 box
//   src/components/passport/stamps/wear.webp the worn ink texture, laid over every stamp
//
// Usage, from the repo root: node --import tsx scripts/gen-stamp-catalog.mjs
// (tsx because the shapes go through src/lib/antimeridian.ts).
//
// An existing frame, ink and motif are kept, so a rerun never changes a stamp
// somebody already has, and a motif set by hand in the JSON stays. A new
// country gets the look least like its neighbours and the busiest countries.
// STAMP_REASSIGN=1 starts over from CHOICES below.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

export const INKS = 8;
export const STYLES = 3;

// What the assignment must know about each frame template, in the order of
// src/components/passport/stamps/frames.tsx: the size of its picture box, and
// the longest name and the longest line under it that still print well.
export const TEMPLATES = [
  { id: "ring", w: 70, h: 54, name: 14, sub: 9 },
  { id: "postmark", w: 70, h: 50, name: 13, sub: 8 },
  { id: "oval-tall", w: 104, h: 66, name: 14, sub: 14 },
  { id: "oval-wide", w: 130, h: 46, name: 18, sub: 17 },
  { id: "scallop", w: 110, h: 52, name: 14, sub: 14 },
  { id: "segments", w: 90, h: 44, name: 14, sub: 10 },
  { id: "disc", w: 116, h: 52, name: 15, sub: 16 },
  { id: "octagon", w: 136, h: 58, name: 20, sub: 17 },
  { id: "hexagon", w: 130, h: 46, name: 13, sub: 15 },
  { id: "arch", w: 124, h: 56, name: 18, sub: 16 },
  { id: "shield", w: 128, h: 60, name: 16, sub: 16 },
  { id: "ticket", w: 112, h: 44, name: 22, sub: 15 },
  { id: "perforated", w: 124, h: 74, name: 40, sub: 16 },
  { id: "triangle", w: 48, h: 40, name: 9, sub: 12 },
  { id: "diamond", w: 62, h: 46, name: 18, sub: 11 },
  { id: "star", w: 104, h: 48, name: 13, sub: 13 },
  { id: "stepped", w: 148, h: 46, name: 18, sub: 19 },
  { id: "plaque", w: 130, h: 52, name: 40, sub: 18 },
  { id: "hills", w: 112, h: 86, name: 26, sub: 16 },
  { id: "card", w: 54, h: 96, name: 24, sub: 13 },
  { id: "ribbon", w: 118, h: 48, name: 18, sub: 12 },
  { id: "tag", w: 116, h: 50, name: 30, sub: 14 },
  { id: "pennant", w: 84, h: 58, name: 40, sub: 18 },
  { id: "pin", w: 84, h: 58, name: 16, sub: 16 },
];

// Hand picked looks for the most travelled countries, by ISO code: the motif
// (a key of src/components/passport/stamps/motifs.ts), and where it matters the
// template, the ink and the style. Listed in the order they get to choose.
export const CHOICES = {
  DK: ["lighthouse", "ring", 0, 0],
  SE: ["skiing", "perforated", 1, 1],
  NO: ["fjord", "shield", 3, 0],
  DE: ["gate", "octagon", 6, 2],
  FR: ["eiffel", "oval-tall", 1, 1],
  ES: ["molinos", "scallop", 5, 0],
  IT: ["colosseum", "arch", 2, 1],
  GR: ["temple", "segments", 1, 0],
  GB: ["bigben", "plaque", 7, 0],
  US: ["skyline", "ticket", 1, 0],
  TH: ["longtail", "pin", 4, 0],
  IS: ["volcano", "hexagon", 3, 0],
  JP: ["fuji", "disc", 0, 0],
  PT: ["tram", "postmark", 1, 0],
  MA: ["kasbah", "star", 5, 1],
  CA: ["rockies", "hills", 0, 0],
  CL: ["torres", "card", 4, 0],
  HR: ["sail", "ribbon", 3, 0],
  FI: ["cabin", "tag", 1, 0],
  AT: ["cablecar", "oval-wide", 0, 1],
  PE: ["machu", "stepped", 5, 0],
  NL: ["windmill", "diamond", 5, 0],
  CH: ["matterhorn", "triangle", 0, 0],
  TR: ["balloons", "disc", 3, 0],
  PL: ["gables", "plaque", 0, 1],
  CZ: ["bridge", "arch", 4, 0],
  IE: ["shamrock", "segments", 2, 1],
  EG: ["pyramids", "triangle", 5, 1],
  AU: ["opera", "pennant", 5, 0],
  AE: ["towers", "octagon", 5, 0],
  VN: ["junk", "hexagon", 2, 0],
  MT: ["luzzu", "ring", 3, 1],
  CY: ["seastacks", "oval-wide", 3, 0],
  BE: ["belfry", "pin", 6, 1],
  HU: ["chainbridge", "ticket", 2, 1],
  EE: ["citywall", "shield", 4, 1],
  LV: ["dunes", "stepped", 2, 0],
  MX: ["steppyramid", "scallop", 2, 1],
  CU: ["oldcar", "ticket", 0, 2],
  BR: ["sugarloaf", "ribbon", 2, 0],
  AR: ["waterfall", "diamond", 1, 0],
  TN: ["door"], ZA: ["tablemountain"], KE: ["giraffe"], TZ: ["kilimanjaro"],
  ID: ["terraces"], MY: ["twintowers"], SG: ["supertrees"], CN: ["greatwall"],
  IN: ["tajmahal"], LK: ["viaduct"], MV: ["bungalow"], NP: ["himalaya"],
  JO: ["petra"], IL: ["plateau"], NZ: ["kiwi"], RU: ["matryoshka"],
  KR: ["palacegate"], PH: ["outrigger"], DO: ["beach"], GL: ["iceberg"],
  FO: ["turfhouses"], AQ: ["penguin"], TV: ["atoll"],
};

// Codes and regions the dataset lacks or writes differently.
const FIXES = {
  "n-cyprus": { code2: null, code3: null, region: "Southern Europe" },
  somaliland: { code2: null, code3: null, region: "Eastern Africa" },
  kosovo: { code3: "XKX" },
};

const hash = (s) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);

// ---- which look each country gets ----

const splitFrame = (frame) => ({ template: frame % TEMPLATES.length, style: Math.floor(frame / TEMPLATES.length) });

/**
 * Gives every country a frame and an ink no other country has, and keeps
 * neighbours and the hand picked countries apart. Input rows: { key, code2,
 * nameLength, subLength, region, borders: keys, aspect, frame?, ink?, motif? }.
 */
export function assignLooks(rows, choices = CHOICES) {
  const done = new Map();
  const rank = new Map(Object.keys(choices).map((code, i) => [code, i]));
  const isPopular = (row) => rank.has(row.code2);
  const place = (row, look) => done.set(row.key, { row, ...look, ...splitFrame(look.frame) });

  for (const row of rows) if (row.frame != null && row.ink != null) place(row, row);

  const waiting = rows
    .filter((row) => !done.has(row.key))
    .sort((a, b) => (rank.get(a.code2) ?? 999) - (rank.get(b.code2) ?? 999) || a.key.localeCompare(b.key));
  for (const row of waiting) {
    const [motif = null, wantTemplate, wantInk, wantStyle] = choices[row.code2] ?? [];
    let best = null;
    for (let template = 0; template < TEMPLATES.length; template++) {
      if (wantTemplate && TEMPLATES[template].id !== wantTemplate) continue;
      const t = TEMPLATES[template];
      let base = row.nameLength > t.name ? 500 + 20 * (row.nameLength - t.name) : 0;
      base += 15 * Math.max(0, (row.subLength ?? 0) - t.sub);
      // How small the silhouette gets in this template's picture box.
      if (!motif && row.aspect) {
        const side = Math.sqrt(Math.min(t.w, t.h * row.aspect) * Math.min(t.h, t.w / row.aspect));
        base += Math.max(0, 66 - side) * 0.7;
      }
      for (let style = 0; style < STYLES; style++) {
        if (wantStyle != null && style !== wantStyle) continue;
        for (let ink = 0; ink < INKS; ink++) {
          if (wantInk != null && ink !== wantInk) continue;
          const frame = style * TEMPLATES.length + template;
          let cost = base + (hash(row.key + frame + "/" + ink) % 100) / 100;
          for (const o of done.values()) {
            const sameT = o.template === template;
            const sameI = o.ink === ink;
            if (sameT && sameI && o.style === style) cost += 10000;
            if (row.borders.includes(o.row.key)) cost += (sameT ? 60 : 0) + (sameI ? 20 : 0);
            else if (o.row.region === row.region) cost += (sameT ? 14 : 0) + (sameI ? 3 : 0);
            if (isPopular(row) && isPopular(o.row)) cost += (sameT ? 10 : 0) + (sameT && sameI ? 60 : 0);
            cost += (sameT ? 1.6 : 0) + (sameI ? 0.4 : 0) + (sameT && sameI ? 3 : 0);
          }
          if (!best || cost < best.cost) best = { cost, frame, ink };
        }
      }
    }
    if (!best) throw new Error(`no look fits ${row.key}: unknown template in CHOICES?`);
    place(row, { frame: best.frame, ink: best.ink, motif: row.motif ?? motif });
  }
  return new Map([...done].map(([key, { frame, ink, motif }]) => [key, { frame, ink, motif: motif ?? null }]));
}

// ---- silhouettes ----

// Where the plain rule (the largest part and everything near it) picks too
// much: only parts whose middle passes are kept. Alaska would shrink the
// United States to half its size, Svalbard would do the same to Norway.
const KEEP = {
  840: ([lng, lat]) => lng > -130 && lat > 24,
  578: ([lng, lat]) => lng > 0 && lat < 72,
  554: ([lng, lat]) => lng > 160 && lat > -48,
};

const RAD = Math.PI / 180;

// Lambert azimuthal equal area around a centre: big northern countries keep
// their familiar shape instead of being stretched sideways.
function projector([lng0, lat0]) {
  const s0 = Math.sin(lat0 * RAD);
  const c0 = Math.cos(lat0 * RAD);
  return ([lng, lat]) => {
    const l = (lng - lng0) * RAD;
    const s = Math.sin(lat * RAD);
    const c = Math.cos(lat * RAD);
    const k = Math.sqrt(2 / Math.max(1e-6, 1 + s0 * s + c0 * c * Math.cos(l)));
    return [k * c * Math.sin(l), -k * (c0 * s - s0 * c * Math.cos(l))];
  };
}

export function boxOf(points) {
  const b = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of points) {
    if (x < b[0]) b[0] = x;
    if (y < b[1]) b[1] = y;
    if (x > b[2]) b[2] = x;
    if (y > b[3]) b[3] = y;
  }
  return b;
}
const middle = (b) => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
const join = (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
const gap = (a, b) =>
  Math.hypot(Math.max(0, a[0] - b[2], b[0] - a[2]), Math.max(0, a[1] - b[3], b[1] - a[3]));

const area = (ring) =>
  Math.abs(ring.reduce((sum, p, i) => sum + p[0] * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * p[1], 0)) / 2;

// Douglas-Peucker on an open line.
function simplify(points, tolerance) {
  if (points.length < 3) return points;
  const [a, b] = [points[0], points[points.length - 1]];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let far = 0;
  let at = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i];
    const d = len
      ? Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / len
      : Math.hypot(p[0] - a[0], p[1] - a[1]);
    if (d > far) [far, at] = [d, i];
  }
  if (far <= tolerance) return [a, b];
  return [...simplify(points.slice(0, at + 1), tolerance).slice(0, -1), ...simplify(points.slice(at), tolerance)];
}

// Rounds the corners of a closed ring. Tiny islands have a handful of points
// in the source, and would print as a shard of glass.
function soften(ring) {
  return ring.slice(0, -1).flatMap((p, i) => {
    const q = ring[i + 1];
    return [
      [p[0] * 0.75 + q[0] * 0.25, p[1] * 0.75 + q[1] * 0.25],
      [p[0] * 0.25 + q[0] * 0.75, p[1] * 0.25 + q[1] * 0.75],
    ];
  });
}
const close = (points) => [...points, points[0]];

// Closed ring to a compact relative path, one decimal, "" when it collapses.
function ringPath(ring, tolerance) {
  const open = ring.slice(0, -1);
  // Split at the point farthest from the start, or a closed line has no length.
  let half = 0;
  open.forEach((p, i) => {
    if (Math.hypot(p[0] - open[0][0], p[1] - open[0][1]) > Math.hypot(open[half][0] - open[0][0], open[half][1] - open[0][1])) half = i;
  });
  if (half === 0) return "";
  const line = [
    ...simplify(open.slice(0, half + 1), tolerance).slice(0, -1),
    ...simplify([...open.slice(half), open[0]], tolerance).slice(0, -1),
  ].map(([x, y]) => [Math.round(x * 10), Math.round(y * 10)]);
  const kept = line.filter((p, i) => i === 0 || p[0] !== line[i - 1][0] || p[1] !== line[i - 1][1]);
  if (kept.length < 3) return "";
  const n = (v) => String(v / 10).replace(/^(-?)0\./, "$1.");
  let d = "M" + n(kept[0][0]) + " " + n(kept[0][1]) + "l";
  for (let i = 1; i < kept.length; i++) {
    const pair = n(kept[i][0] - kept[i - 1][0]) + " " + n(kept[i][1] - kept[i - 1][1]);
    d += i > 1 && !pair.startsWith("-") ? " " + pair : pair;
  }
  return d + "z";
}

/**
 * The silhouette of a country in a 100 by 100 box: its largest part and the
 * parts near it, so far overseas parts never shrink it. Polygons are lists of
 * [lng, lat] rings, already unwrapped. Returns { path, aspect }.
 */
export function silhouette(polygons, keep) {
  const parts = polygons.map((rings) => ({ rings, box: boxOf(rings[0]) }));
  const size = (part) => area(part.rings[0]) * Math.cos(middle(part.box)[1] * RAD);
  const main = parts.reduce((a, b) => (size(b) > size(a) ? b : a));
  const mainLng = middle(main.box)[0];
  // Parts on the other side of the antimeridian move next to the main one.
  for (const part of parts) {
    const turn = Math.round((mainLng - middle(part.box)[0]) / 360) * 360;
    if (turn) part.rings = part.rings.map((ring) => ring.map(([x, y]) => [x + turn, y]));
  }
  // An ice cap reaches the pole and all longitudes: look straight down on it.
  const polar = main.box[1] < -85;
  const project = projector(polar ? [0, -90] : middle(main.box));
  const tiny = Math.hypot(main.box[2] - main.box[0], main.box[3] - main.box[1]) < 0.7;
  let flat = parts
    .filter((part) => part === main || !keep || keep(middle(part.box)))
    .map((part) => {
      const rings = part.rings
        .map((ring) => ring.filter(([, lat]) => !polar || lat > -89.9).map(project))
        .map((ring) => (tiny && ring.length < 20 ? close(soften(close(soften(ring)))) : ring));
      return { rings, box: boxOf(rings[0]), main: part === main };
    });
  let box = flat.find((part) => part.main).box;
  const kept = flat.filter((part) => part.main);
  flat = flat.filter((part) => !part.main);
  for (let grew = true; grew; ) {
    grew = false;
    // The reach follows what is kept so far, so an island chain holds together.
    const reach = Math.max(0.16 * Math.hypot(box[2] - box[0], box[3] - box[1]), 0.012);
    const near = flat.filter((part) => gap(part.box, box) <= reach);
    if (near.length) {
      grew = true;
      kept.push(...near);
      flat = flat.filter((part) => !near.includes(part));
      for (const part of near) box = join(box, part.box);
    }
  }
  const [w, h] = [box[2] - box[0], box[3] - box[1]];
  const scale = 100 / Math.max(w, h);
  const toBox = ([x, y]) => [(x - box[0]) * scale + (100 - w * scale) / 2, (y - box[1]) * scale + (100 - h * scale) / 2];
  const path = kept
    .map((part) => {
      const [bw, bh] = [(part.box[2] - part.box[0]) * scale, (part.box[3] - part.box[1]) * scale];
      // A speck prints as dirt.
      if (!part.main && Math.max(bw, bh) < 1.5) return "";
      const [outer, ...holes] = part.rings.map((ring) => ringPath(ring.map(toBox), 0.35));
      // Only a hole one can see: Lesotho in South Africa, not a pond.
      return outer + holes.filter((_, i) => area(part.rings[i + 1].map(toBox)) > 4).join("");
    })
    .join("");
  return { path, aspect: w / h };
}

// ---- worn ink ----

// Alpha only: 1 where the ink took, less in soft patches and small specks.
export function wearPixels(size) {
  let seed = 20261224;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const noise = (cells) => {
    const grid = Array.from({ length: cells * cells }, random);
    const at = (x, y) => grid[(y % cells) * cells + (x % cells)];
    const ease = (t) => t * t * (3 - 2 * t);
    return (x, y) => {
      const [u, v] = [(x / size) * cells, (y / size) * cells];
      const [i, j] = [Math.floor(u), Math.floor(v)];
      const [a, b] = [ease(u - i), ease(v - j)];
      return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
    };
  };
  const [large, medium, small, grain] = [noise(9), noise(22), noise(64), noise(128)];
  const data = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const patch = large(x, y) * 0.5 + medium(x, y) * 0.3 + small(x, y) * 0.2;
      const fade = Math.min(1, Math.max(0, (patch - 0.58) / 0.12));
      const speck = 0.5 * Math.min(1, Math.max(0, (small(x, y) * 0.45 + grain(x, y) * 0.55 - 0.76) / 0.08));
      const mottle = grain(x, y) * (0.08 + 0.26 * fade);
      data[(y * size + x) * 4 + 3] = Math.round(255 * Math.max(0.42, 1 - fade * 0.26 - speck - mottle));
    }
  }
  return data;
}

// ---- files ----

async function main() {
  const root = process.cwd();
  const read = (file) => JSON.parse(readFileSync(path.join(root, file), "utf8"));
  const require = createRequire(path.join(root, "package.json"));
  const { feature } = require("topojson-client");
  const { unwrapPolygon } = await import(pathToFileURL(path.join(root, "src/lib/antimeridian.ts")).href);
  const { OWN_NAMES } = await import(pathToFileURL(path.join(root, "src/components/passport/stamps/own-names.ts")).href);
  const countries = read("src/lib/country-catalog.json");
  const atlas = read("node_modules/world-atlas/countries-50m.json");
  const dataset = require("world-countries");
  const slugOf = { Kosovo: "kosovo", "N. Cyprus": "n-cyprus", Somaliland: "somaliland" };

  const polygons = new Map();
  for (const f of feature(atlas, atlas.objects.countries).features) {
    const key = f.id ?? slugOf[f.properties.name];
    if (!key || !f.geometry || polygons.has(key)) continue;
    const list = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
    polygons.set(key, list.map(unwrapPolygon));
  }

  const catalogFile = "src/lib/passport/stamp-catalog.json";
  const keepOld = existsSync(path.join(root, catalogFile)) && process.env.STAMP_REASSIGN !== "1";
  const old = new Map((keepOld ? read(catalogFile) : []).map((entry) => [entry.key, entry]));

  const shapes = {};
  const byKey = new Map(dataset.map((d) => [d.cca2 === "XK" ? "kosovo" : d.ccn3, d]));
  const keyOfCode = new Map([...byKey].map(([key, d]) => [d.cca3, key]));
  const rows = countries.map(({ key, name, continent }) => {
    const d = byKey.get(key);
    const drawn = polygons.has(key) ? silhouette(polygons.get(key), KEEP[key]) : null;
    if (drawn) shapes[key] = drawn.path;
    const { frame, ink, motif } = old.get(key) ?? {};
    const own = OWN_NAMES[key];
    return {
      key,
      code2: d?.cca2 ?? null,
      code3: d?.cca3 ?? null,
      region: d?.subregion || continent,
      ...FIXES[key],
      // Two names, the first on two lines, need a roomy template.
      nameLength: own ? own.length + (own.length > 14 ? 8 : 0) : name.length,
      subLength: own ? name.length : 0,
      borders: (d?.borders ?? []).map((code) => keyOfCode.get(code)),
      aspect: drawn?.aspect ?? null,
      frame,
      ink,
      motif,
    };
  });
  const looks = assignLooks(rows);
  const catalog = rows.map(({ key, code2, code3, region }) => ({ key, code2, code3, region, ...looks.get(key) }));

  // One entry per line: a changed stamp is a one line diff.
  const lines = (items) => items.join(",\n");
  writeFileSync(path.join(root, catalogFile), "[\n" + lines(catalog.map((c) => "  " + JSON.stringify(c))) + "\n]\n");
  const shapeLines = Object.entries(shapes).map(([key, d]) => "  " + JSON.stringify(key) + ": " + JSON.stringify(d));
  const shapeText = "{\n" + lines(shapeLines) + "\n}\n";
  writeFileSync(path.join(root, "src/lib/passport/stamp-shapes.json"), shapeText);

  const size = 512;
  const wear = await require("sharp")(wearPixels(size), { raw: { width: size, height: size, channels: 4 } })
    .webp({ quality: 1, alphaQuality: 45, effort: 6 })
    .toBuffer();
  writeFileSync(path.join(root, "src/components/passport/stamps/wear.webp"), wear);

  const longest = Object.entries(shapes).sort((a, b) => b[1].length - a[1].length)[0];
  console.log(
    `${catalog.length} stamps, ${catalog.filter((c) => c.motif).length} with a motif, ${Object.keys(shapes).length} silhouettes\n` +
      `shapes ${Math.round(shapeText.length / 1024)} KB, longest ${longest[0]} ${longest[1].length} bytes, wear ${Math.round(wear.length / 1024)} KB`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) await main();
