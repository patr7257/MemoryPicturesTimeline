import { test } from "node:test";
import assert from "node:assert/strict";
import { assignLooks, boxOf, silhouette, wearPixels, CHOICES, INKS, STYLES, TEMPLATES } from "./gen-stamp-catalog.mjs";

const row = (key, over = {}) => ({ key, code2: key.toUpperCase(), nameLength: 8, region: "R", borders: [], aspect: 1, ...over });
const square = (lng, lat, side) => [[[lng, lat], [lng + side, lat], [lng + side, lat + side], [lng, lat + side], [lng, lat]]];
const numbers = (path) => path.match(/-?\d*\.?\d+/g).map(Number);

test("assignLooks gives every country its own frame and ink, and neighbours differ in both", () => {
  const keys = Array.from({ length: 240 }, (_, i) => `q${i}`);
  const rows = keys.map((key, i) => row(key, { borders: [keys[i - 1], keys[i + 1]].filter(Boolean), region: `R${i % 25}` }));
  const looks = assignLooks(rows, {});
  const all = [...looks.values()];
  assert.equal(new Set(all.map((l) => `${l.frame}/${l.ink}`)).size, 240);
  assert.ok(all.every((l) => l.frame >= 0 && l.frame < TEMPLATES.length * STYLES && l.ink >= 0 && l.ink < INKS));
  for (let i = 1; i < keys.length; i++) {
    const [a, b] = [looks.get(keys[i - 1]), looks.get(keys[i])];
    assert.notEqual(a.frame % TEMPLATES.length, b.frame % TEMPLATES.length);
    assert.notEqual(a.ink, b.ink);
  }
});

test("assignLooks keeps an existing look and a motif drawn later", () => {
  const looks = assignLooks([row("aa", { frame: 5, ink: 2, motif: "mine" }), row("bb", { frame: 7, ink: 1, motif: null }), row("cc")], { BB: ["choice"], CC: ["choice"] });
  assert.deepEqual(looks.get("aa"), { frame: 5, ink: 2, motif: "mine" });
  assert.deepEqual(looks.get("bb"), { frame: 7, ink: 1, motif: null });
  assert.equal(looks.get("cc").motif, "choice");
});

test("assignLooks follows a hand picked look and keeps a long name out of a small frame", () => {
  const looks = assignLooks([row("dk"), row("zz", { nameLength: 35 })], { DK: ["lighthouse", "ring", 0, 1] });
  assert.deepEqual(looks.get("dk"), { frame: TEMPLATES.length, ink: 0, motif: "lighthouse" });
  assert.ok(TEMPLATES[looks.get("zz").frame % TEMPLATES.length].name >= 35);
});

test("assignLooks refuses a choice with an unknown template", () => {
  assert.throws(() => assignLooks([row("dk")], { DK: ["x", "no-such-frame"] }), /no look fits dk/);
});

test("the choices name real templates", () => {
  const ids = new Set(TEMPLATES.map((t) => t.id));
  for (const [code, [motif, template]] of Object.entries(CHOICES)) {
    assert.ok(motif, code);
    if (template) assert.ok(ids.has(template), code);
  }
});

test("silhouette fills the box and drops a far overseas part but keeps a near island", () => {
  const main = square(0, 40, 10);
  const alone = silhouette([main]);
  assert.equal(silhouette([main, square(-55, 3, 3)]).path, alone.path);
  const withIsland = silhouette([main, square(11, 41, 1)]).path;
  assert.equal(withIsland.match(/M/g).length, 2);
  const [x, y] = numbers(alone.path);
  assert.ok(x >= 0 && x <= 100 && y >= 0 && y <= 100);
});

test("silhouette moves a part across the antimeridian next to the main one", () => {
  assert.equal(silhouette([square(170, 60, 9), square(-179.5, 62, 3)]).path.match(/M/g).length, 2);
});

test("silhouette asks the keep rule, and looks straight down on an ice cap", () => {
  assert.equal(silhouette([square(0, 40, 10), square(11, 41, 1)], ([lng]) => lng < 10).path.match(/M/g).length, 1);
  const cap = [[[-180, -90], [-180, -70], [-90, -70], [0, -70], [90, -70], [180, -70], [180, -90], [-180, -90]]];
  const { aspect } = silhouette([cap]);
  assert.ok(Math.abs(aspect - 1) < 0.01);
});

test("boxOf is left, top, right, bottom", () => {
  assert.deepEqual(boxOf([[3, 1], [-2, 5]]), [-2, 1, 3, 5]);
});

test("the ink never wears away completely and is mostly there", () => {
  const data = wearPixels(64);
  const alpha = Array.from({ length: 64 * 64 }, (_, i) => data[i * 4 + 3]);
  assert.ok(Math.min(...alpha) >= Math.round(255 * 0.42));
  assert.ok(alpha.reduce((a, b) => a + b) / alpha.length > 255 * 0.8);
  assert.deepEqual(wearPixels(64), data);
});
