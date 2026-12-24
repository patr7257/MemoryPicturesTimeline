// Builds public/flight/: the earth of the flight to a vacation, cut from NASA's
// Blue Marble images (public domain, sources below). Pictures only, no database.
//
//   node scripts/build-flight-earth.mjs            what it would write
//   FLIGHT_EARTH_APPLY=1 node scripts/build-flight-earth.mjs
//
// The originals are fetched once into FLIGHT_EARTH_CACHE (default: a folder in
// the temp directory). Change a picture, then raise the number in its name: the
// browsers keep these files for good (next.config.ts, src/lib/flight-files.ts).
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const NASA = "https://assets.science.nasa.gov/content/dam/science/esd/eo/images";
export const SOURCES = {
  "bm.jpg": `${NASA}/bmng/bmng-topography-bathymetry/july/world.topo.bathy.200407.3x21600x10800.jpg`,
  "night.jpg": `${NASA}/imagerecords/79000/79765/dnb_land_ocean_ice.2012.13500x6750.jpg`,
  "elev.jpg": `${NASA}/bmng/topography/gebco_08_rev_elev_21600x10800.jpg`,
  // NASA's own address for this one is gone; the Internet Archive keeps the copy.
  "clouds2k.jpg": "https://archive.org/download/VE-IMG-2432/cloud_combined_2048.jpg",
};

// The part of the world most flights start in, much sharper than the rest.
// The shader knows the same box: EUROPE_BOX in src/lib/flight-files.ts.
export const EUROPE = { west: -25, east: 45, south: 34, north: 72 };

// The box in pixels of an equirectangular picture of the whole world.
export function cropOf(box, width, height) {
  return {
    left: Math.round(((box.west + 180) / 360) * width),
    top: Math.round(((90 - box.north) / 180) * height),
    width: Math.round(((box.east - box.west) / 360) * width),
    height: Math.round(((box.north - box.south) / 180) * height),
  };
}

const big = { limitInputPixels: false };

const FILES = [
  { name: "earth-1.webp", make: async (sharp, at) => sharp(at("bm.jpg"), big).resize(8192, 4096, { kernel: "lanczos3" }).webp({ quality: 76, effort: 6, smartSubsample: true }) },
  {
    name: "europe-1.webp",
    make: async (sharp, at) => sharp(at("bm.jpg"), big).extract(cropOf(EUROPE, 21600, 10800)).resize(4096, 2224).webp({ quality: 82, effort: 6, smartSubsample: true }),
  },
  // Only the lamps: the red channel holds hardly anything of the blue ground.
  { name: "night-1.webp", make: async (sharp, at) => sharp(at("night.jpg"), big).extractChannel("red").resize(4096, 2048).linear(1.35, -46).webp({ quality: 66, effort: 6 }) },
  // The sea is black and the land starts at a dark grey, so one picture is both
  // the relief and the map of the water.
  { name: "relief-1.webp", make: relief },
  { name: "clouds-1.webp", make: async (sharp, at) => sharp(at("clouds2k.jpg")).greyscale().webp({ quality: 74, effort: 6 }) },
];

async function relief(sharp, at) {
  const { data, info } = await sharp(at("elev.jpg"), big).greyscale().resize(4096, 2048).raw().toBuffer({ resolveWithObject: true });
  const step = info.channels;
  const out = Buffer.alloc(info.width * info.height);
  for (let i = 0; i < out.length; i++) out[i] = reliefGrey(data[i * step]);
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 1 } }).webp({ quality: 74, effort: 6 });
}

// 0 stays 0 (sea); land runs from 64 up, with the low hills spread out.
export function reliefGrey(height) {
  return height < 1 ? 0 : Math.round(64 + 191 * Math.sqrt(Math.min(1, height / 255)));
}

async function main() {
  const apply = process.env.FLIGHT_EARTH_APPLY === "1";
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const cache = process.env.FLIGHT_EARTH_CACHE || path.join(tmpdir(), "flight-earth");
  const target = path.join(root, "public", "flight");
  const at = (file) => path.join(cache, file);
  if (!apply) {
    console.log(`Would write ${FILES.map((f) => f.name).join(", ")} to ${target}. Set FLIGHT_EARTH_APPLY=1 to do it.`);
    return;
  }
  const { default: sharp } = await import("sharp");
  await mkdir(cache, { recursive: true });
  await mkdir(target, { recursive: true });
  for (const [file, url] of Object.entries(SOURCES)) {
    if (await stat(at(file)).catch(() => null)) continue;
    console.log(`Fetching ${url}`);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${res.status} for ${url}`);
    await writeFile(at(file), Buffer.from(await res.arrayBuffer()));
  }
  let total = 0;
  for (const { name, make } of FILES) {
    const out = path.join(target, name);
    await (await make(sharp, at)).toFile(out);
    const { length } = await readFile(out);
    total += length;
    console.log(`${name}  ${Math.round(length / 1024)} kB`);
  }
  console.log(`Together ${(total / 1024 / 1024).toFixed(2)} MB`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
