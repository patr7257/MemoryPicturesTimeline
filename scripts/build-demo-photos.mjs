#!/usr/bin/env node
// Builds the example's photos from the originals kept outside the repo: a 400
// and a 1200 px wide WebP per photo with all metadata dropped (no GPS, no
// EXIF), and src/lib/demo/photos.json with sizes, blurhash and credits. Without
// it a photo could ship with a location inside or without its credit.
// Run from the repo root: DEMO_ORIGINALS=<folder> node scripts/build-demo-photos.mjs
// The folder holds one <photo id>.jpg or .png per picture. Stock pictures are
// listed in its credits.json as { id, title, author, sourceUrl, licence,
// licenceUrl }. A picture whose id ends in -f<number> and is not listed there
// is one of the invented family, made with AI, and is credited as that.
import fs from "node:fs";
import path from "node:path";

import { encode } from "blurhash";
import sharp from "sharp";

const ROOT = process.cwd();
const OUT = path.join(ROOT, "public", "demo-photos");
const JSON_FILE = path.join(ROOT, "src", "lib", "demo", "photos.json");
const MAX_TOTAL_BYTES = 25 * 1024 * 1024;
// Free for commercial use and changes: no share-alike, non-commercial or no-derivatives.
const AI_LICENCE = "AI-made (ElevenLabs)";
const ALLOWED = /^(CC0|Public domain|Unsplash|AI-made \(ElevenLabs\)|CC BY [0-9.]+( [a-z]{2})?)$/;
const PICTURE = /\.(jpe?g|png)$/i;

function fail(message) {
  console.log(`FAILED: ${message}`);
  process.exit(1);
}

const source = process.env.DEMO_ORIGINALS;
if (!source) fail("set DEMO_ORIGINALS to the folder with the originals and credits.json");
if (!fs.existsSync(source)) fail(`no folder ${source}`);
const creditsFile = path.join(source, "credits.json");
const listed = fs.existsSync(creditsFile) ? JSON.parse(fs.readFileSync(creditsFile, "utf8")) : [];
if (!Array.isArray(listed)) fail("credits.json is not a list");
const files = new Map(
  fs
    .readdirSync(source)
    .filter((name) => PICTURE.test(name))
    .map((name) => [name.replace(PICTURE, ""), name]),
);
const stock = new Set(listed.map((c) => c.id));
const credits = [
  ...listed,
  ...[...files.keys()]
    .filter((id) => /-f\d+$/.test(id) && !stock.has(id))
    .sort()
    .map((id) => ({
      id,
      title: "The Holm family (invented)",
      author: "Vacation Timeline",
      sourceUrl: "",
      licence: AI_LICENCE,
    })),
];
if (credits.length === 0) fail(`no photos in ${source}`);

// Everything is checked before anything is written.
const seen = new Set();
for (const c of credits) {
  if (!/^demo-[a-z0-9-]+$/.test(c.id ?? "")) fail(`bad id: ${c.id}`);
  if (seen.has(c.id)) fail(`${c.id} is listed twice`);
  seen.add(c.id);
  for (const key of ["title", "author", "licence"]) {
    if (!c[key]) fail(`${c.id} has no ${key}`);
  }
  if (c.licence !== AI_LICENCE && !c.sourceUrl) fail(`${c.id} has no sourceUrl`);
  if (!ALLOWED.test(c.licence)) fail(`${c.id}: licence not allowed: ${c.licence}`);
  if (c.licence.startsWith("CC BY") && !c.licenceUrl) fail(`${c.id} has no licenceUrl`);
  if (!files.has(c.id)) fail(`${c.id}: no picture ${c.id}.jpg or .png`);
}

fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(path.dirname(JSON_FILE), { recursive: true });

const photos = {};
const written = new Set();
let total = 0;
for (const c of credits) {
  // sharp copies no metadata unless asked; rotate() applies the orientation first.
  const base = sharp(path.join(source, files.get(c.id))).rotate();
  let width = 0;
  let height = 0;
  for (const size of [400, 1200]) {
    const name = `${c.id}-${size}.webp`;
    const { data, info } = await base
      .clone()
      .resize({ width: size, withoutEnlargement: true })
      .webp({ quality: size === 400 ? 72 : 68 })
      .toBuffer({ resolveWithObject: true });
    fs.writeFileSync(path.join(OUT, name), data);
    written.add(name);
    total += data.length;
    ({ width, height } = info);
  }
  const small = await base
    .clone()
    .resize(32, 32, { fit: "inside" })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  photos[c.id] = {
    width,
    height,
    blurhash: encode(new Uint8ClampedArray(small.data), small.info.width, small.info.height, 4, 3),
    title: c.title,
    author: c.author,
    sourceUrl: c.sourceUrl ?? "",
    licence: c.licence,
    licenceUrl: c.licenceUrl ?? "",
  };
}

// A photo dropped from the list leaves no file behind.
for (const name of fs.readdirSync(OUT)) {
  if (name.endsWith(".webp") && !written.has(name)) fs.rmSync(path.join(OUT, name));
}
fs.writeFileSync(JSON_FILE, `${JSON.stringify(photos, null, 1)}\n`, "utf8");

console.log(`${credits.length} photos, ${written.size} files, ${(total / 1024 / 1024).toFixed(1)} MB`);
if (total > MAX_TOTAL_BYTES) fail("more than 25 MB");
