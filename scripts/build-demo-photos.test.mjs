import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import sharp from "sharp";

const SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), "build-demo-photos.mjs");
const tmp = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));
const run = (cwd, originals) =>
  spawnSync(process.execPath, [SCRIPT], {
    cwd,
    encoding: "utf8",
    input: "",
    timeout: 60_000,
    env: { ...process.env, DEMO_ORIGINALS: originals ?? "" },
  });

const credit = {
  id: "demo-p-test",
  title: "A",
  author: "B",
  sourceUrl: "https://example.org/a",
  licence: "CC0",
  licenceUrl: "",
};

async function originals(credits) {
  const dir = tmp("orig-");
  await sharp({ create: { width: 1600, height: 1200, channels: 3, background: "#468" } })
    .withExif({ IFD0: { Copyright: "secret-marker" } })
    .jpeg()
    .toFile(path.join(dir, "demo-p-test.jpg"));
  fs.writeFileSync(path.join(dir, "credits.json"), JSON.stringify(credits));
  return dir;
}

test("writes both sizes without metadata, and the credits", async () => {
  const root = tmp("root-");
  fs.mkdirSync(path.join(root, "public", "demo-photos"), { recursive: true });
  fs.writeFileSync(path.join(root, "public", "demo-photos", "old-400.webp"), "x");
  const result = run(root, await originals([credit]));
  assert.equal(result.status, 0, result.stdout + result.stderr);

  const out = path.join(root, "public", "demo-photos");
  assert.deepEqual(fs.readdirSync(out).sort(), ["demo-p-test-1200.webp", "demo-p-test-400.webp"]);
  for (const [size, width] of [[400, 400], [1200, 1200]]) {
    const meta = await sharp(fs.readFileSync(path.join(out, `demo-p-test-${size}.webp`))).metadata();
    assert.equal(meta.width, width);
    assert.equal(meta.exif, undefined);
    assert.equal(meta.xmp, undefined);
  }
  const json = JSON.parse(fs.readFileSync(path.join(root, "src", "lib", "demo", "photos.json"), "utf8"));
  assert.equal(json["demo-p-test"].width, 1200);
  assert.equal(json["demo-p-test"].height, 900);
  assert.equal(json["demo-p-test"].licence, "CC0");
  assert.ok(json["demo-p-test"].blurhash.length > 10);
});

test("refuses a licence that forbids use, and writes nothing", async () => {
  for (const licence of ["CC BY-SA 4.0", "CC BY-NC 2.0", "CC BY-ND 2.0"]) {
    const root = tmp("root-");
    const result = run(root, await originals([{ ...credit, licence, licenceUrl: "x" }]));
    assert.equal(result.status, 1, licence);
    assert.match(result.stdout, /licence not allowed/);
    assert.equal(fs.existsSync(path.join(root, "public")), false);
  }
});

test("credits an unlisted family picture as AI made", async () => {
  const root = tmp("root-");
  const dir = await originals([credit]);
  fs.copyFileSync(path.join(dir, "demo-p-test.jpg"), path.join(dir, "demo-photo-x-f1.jpg"));
  const result = run(root, dir);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  const json = JSON.parse(fs.readFileSync(path.join(root, "src", "lib", "demo", "photos.json"), "utf8"));
  assert.equal(json["demo-photo-x-f1"].licence, "AI-made (ElevenLabs)");
  assert.equal(json["demo-photo-x-f1"].author, "Vacation Timeline");
  assert.equal(json["demo-photo-x-f1"].sourceUrl, "");
});

test("fails without originals or with an empty folder", async () => {
  assert.equal(run(tmp("root-")).status, 1);
  const empty = run(tmp("root-"), tmp("empty-"));
  assert.equal(empty.status, 1);
  assert.match(empty.stdout, /no photos/);
});
