import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { EUROPE, cropOf, reliefGrey } from "./build-flight-earth.mjs";

test("cuts the box out of a picture of the world", () => {
  assert.deepEqual(cropOf({ west: -180, east: 180, south: -90, north: 90 }, 360, 180), { left: 0, top: 0, width: 360, height: 180 });
  assert.deepEqual(cropOf(EUROPE, 21600, 10800), { left: 9300, top: 1080, width: 4200, height: 2280 });
});

test("the shader knows the same box", () => {
  const source = readFileSync(new URL("../src/lib/flight-files.ts", import.meta.url), "utf8");
  const box = source.match(/EUROPE_BOX = \{ west: (\S+), east: (\S+), south: (\S+), north: (\S+) \}/);
  assert.deepEqual(box.slice(1).map(Number), [EUROPE.west, EUROPE.east, EUROPE.south, EUROPE.north]);
});

test("keeps the sea black and well apart from the lowest land", () => {
  assert.equal(reliefGrey(0), 0);
  assert.ok(reliefGrey(1) >= 64);
  assert.equal(reliefGrey(255), 255);
});
