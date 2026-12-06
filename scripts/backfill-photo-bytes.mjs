#!/usr/bin/env node
// Fills photos.bytes for photos stored before sizes were metered: the size of
// the original plus the 400 and 1200 thumbnails, read with a HEAD request per
// object. A photo with a missing object is listed by id and skipped. Dry run by
// default: nothing is written and no timestamp is ever touched.
// Run from the repo root: pnpm backfill:photo-bytes   (node scripts/backfill-photo-bytes.mjs)
//   BACKFILL_PHOTO_BYTES_APPLY=1  write the sizes, one photo at a time (asks first
//                                 when a terminal is attached; an interrupted run keeps its progress)
// Needs DATABASE_URL and the R2_* keys in .env.
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import { pathToFileURL } from "node:url";
import { HeadObjectCommand, S3Client } from "@aws-sdk/client-s3";
import pg from "pg";

const CONCURRENCY = 8;
const PROGRESS_EVERY = 200;

export function applyRequested(env) {
  return env.BACKFILL_PHOTO_BYTES_APPLY === "1";
}

// The total of the three sizes, or null when any object is missing.
export function sumSizes(sizes) {
  let total = 0;
  for (const s of sizes) {
    if (s === null || s === undefined) return null;
    total += s;
  }
  return total;
}

// Runs fn over items with at most limit calls in flight, results in item order.
export async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i], i);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

// One photo: HEAD its three keys, then write the sum only when apply is set and
// nothing is missing. head(key) gives a size or null; write(bytes, id) gives the
// number of rows changed. A head that throws propagates. Never guesses a size.
export async function measurePhoto(photo, { head, write, apply }) {
  const sizes = [];
  for (const key of [photo.r2_key_original, photo.r2_key_400, photo.r2_key_1200]) sizes.push(await head(key));
  const bytes = sumSizes(sizes);
  if (bytes === null) return { status: "missing", bytes: null, changed: 0 };
  if (!apply) return { status: "would-write", bytes, changed: 0 };
  return { status: "written", bytes, changed: await write(bytes, photo.id) };
}

export function summaryLine({ checked, filled, missing, verb = "to write" }) {
  return `Checked ${checked} photos: ${filled} sizes ${verb}, ${missing} skipped for a missing object.`;
}

function r2Client(env) {
  return new S3Client({
    region: "auto",
    endpoint: `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: env.R2_ACCESS_KEY_ID ?? "", secretAccessKey: env.R2_SECRET_ACCESS_KEY ?? "" },
    forcePathStyle: true,
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
}

// Null when the object does not exist; any other error throws.
async function headSize(client, bucket, key) {
  try {
    const res = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    if (res.ContentLength === undefined) throw new Error(`HEAD for ${key} gave no ContentLength`);
    return res.ContentLength;
  } catch (err) {
    if (err?.name === "NotFound" || err?.$metadata?.httpStatusCode === 404) return null;
    throw err;
  }
}

async function confirm(question) {
  if (!process.stdin.isTTY) return true;
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    return /^y(es)?$/i.test((await rl.question(`${question} [y/N] `)).trim());
  } finally {
    rl.close();
  }
}

function fail(message) {
  console.error(`FAILED: ${message}`);
  process.exit(1);
}

async function main() {
  const envPath = path.join(process.cwd(), ".env");
  if (fs.existsSync(envPath)) process.loadEnvFile(envPath);
  if (!process.env.DATABASE_URL) fail("DATABASE_URL is not set (run from the repo root with a .env).");
  for (const k of ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET"]) {
    if (!process.env[k]) fail(`${k} is not set (run from the repo root with a .env).`);
  }
  const apply = applyRequested(process.env);
  const client = r2Client(process.env);
  const bucket = process.env.R2_BUCKET;

  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 15000, statement_timeout: 60000 });
  try {
    const { rows } = await pool.query(
      "SELECT id, r2_key_original, r2_key_400, r2_key_1200 FROM photos WHERE bytes IS NULL ORDER BY id",
    );
    if (rows.length === 0) fail("checked 0 photos (none has a null size); is DATABASE_URL the right database?");
    if (apply && !(await confirm(`Read ${rows.length} photos from storage and write their sizes?`))) {
      fail("nothing written, you said no.");
    }

    let done = 0;
    let filled = 0;
    let changed = 0;
    const missing = [];
    const head = (key) => headSize(client, bucket, key);
    // Written per photo so an interrupted run keeps what it has done.
    const write = async (bytes, id) =>
      (await pool.query("UPDATE photos SET bytes = $1 WHERE id = $2 AND bytes IS NULL", [bytes, id])).rowCount ?? 0;
    await mapLimit(rows, CONCURRENCY, async (r) => {
      const m = await measurePhoto(r, { head, write, apply });
      if (m.status === "missing") missing.push(r.id);
      else filled++;
      changed += m.changed;
      done++;
      if (done % PROGRESS_EVERY === 0) console.log(`  ${done} of ${rows.length} photos read`);
    });

    console.log(summaryLine({ checked: rows.length, filled: apply ? changed : filled, missing: missing.length, verb: apply ? "written" : "to write" }));
    for (const id of missing.sort()) console.log(`  missing object: photo ${id}`);
    if (!apply) console.log("Dry run only. Set BACKFILL_PHOTO_BYTES_APPLY=1 to write.");
  } finally {
    await pool.end();
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main().catch((err) => fail(err instanceof Error ? err.message : String(err)));
}
