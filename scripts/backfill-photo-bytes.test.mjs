import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { applyRequested, mapLimit, measurePhoto, sumSizes, summaryLine } from "./backfill-photo-bytes.mjs";

const SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), "backfill-photo-bytes.mjs");
const tmp = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));

test("apply only for BACKFILL_PHOTO_BYTES_APPLY=1", () => {
  assert.equal(applyRequested({}), false);
  assert.equal(applyRequested({ BACKFILL_PHOTO_BYTES_APPLY: "1" }), true);
  assert.equal(applyRequested({ BACKFILL_PHOTO_BYTES_APPLY: "yes" }), false);
});

test("sumSizes adds the sizes and is null when any object is missing", () => {
  assert.equal(sumSizes([100, 20, 3]), 123);
  assert.equal(sumSizes([100, 0, 3]), 103);
  assert.equal(sumSizes([100, null, 3]), null);
  assert.equal(sumSizes([null, null, null]), null);
});

test("mapLimit keeps order and never runs more than the limit at once", async () => {
  let inFlight = 0;
  let peak = 0;
  const out = await mapLimit([1, 2, 3, 4, 5, 6, 7], 3, async (n) => {
    inFlight++;
    peak = Math.max(peak, inFlight);
    await new Promise((r) => setTimeout(r, 5));
    inFlight--;
    return n * 2;
  });
  assert.deepEqual(out, [2, 4, 6, 8, 10, 12, 14]);
  assert.equal(peak, 3);
});

test("summary line", () => {
  assert.equal(summaryLine({ checked: 5, filled: 4, missing: 1 }), "Checked 5 photos: 4 sizes to write, 1 skipped for a missing object.");
});

test("refuses without DATABASE_URL, exits 1 and never waits for input", () => {
  const env = { ...process.env };
  delete env.DATABASE_URL;
  delete env.BACKFILL_PHOTO_BYTES_APPLY;
  const r = spawnSync(process.execPath, [SCRIPT], { cwd: tmp("bytes-"), env, encoding: "utf8", input: "", timeout: 20000 });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /DATABASE_URL is not set/);
});

const PHOTO = { id: "p1", r2_key_original: "o", r2_key_400: "a", r2_key_1200: "b" };
const SIZES = { o: 1000, a: 20, b: 3 };

test("measurePhoto dry run reads the sizes and never writes", async () => {
  const writes = [];
  const m = await measurePhoto(PHOTO, { head: async (k) => SIZES[k], write: async (...a) => writes.push(a), apply: false });
  assert.deepEqual(m, { status: "would-write", bytes: 1023, changed: 0 });
  assert.equal(writes.length, 0);
});

test("measurePhoto with a missing object never writes and reports missing", async () => {
  const writes = [];
  const m = await measurePhoto(PHOTO, { head: async (k) => (k === "a" ? null : SIZES[k]), write: async (...a) => writes.push(a), apply: true });
  assert.equal(m.status, "missing");
  assert.equal(writes.length, 0);
});

test("measurePhoto in apply mode writes once, with the exact sum", async () => {
  const writes = [];
  const m = await measurePhoto(PHOTO, { head: async (k) => SIZES[k], write: async (bytes, id) => (writes.push([bytes, id]), 1), apply: true });
  assert.deepEqual(writes, [[1023, "p1"]]);
  assert.deepEqual(m, { status: "written", bytes: 1023, changed: 1 });
});

test("measurePhoto lets a failing head propagate and writes nothing", async () => {
  const writes = [];
  await assert.rejects(
    measurePhoto(PHOTO, { head: async () => { throw new Error("boom"); }, write: async (...a) => writes.push(a), apply: true }),
    /boom/,
  );
  assert.equal(writes.length, 0);
});
