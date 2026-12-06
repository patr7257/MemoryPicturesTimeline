#!/usr/bin/env node
// Report-only comparison of the R2 bucket with the database: objects no photo
// points at (orphans, with their size) and photos whose original is missing from
// the bucket. It lists, reads and prints. It has no delete or write call of any kind.
// Run from the repo root: pnpm storage:audit   (node scripts/storage-audit.mjs)
// Run it when no uploads are in progress: an upload between its two reads (the
// bucket, then the database) shows as a false orphan or a false missing original.
// Needs DATABASE_URL and the R2_* keys in .env. Exit 0 when it ran, whatever it
// found; exit 1 on a failure or when the bucket listing is empty.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { ListObjectsV2Command, S3Client } from "@aws-sdk/client-s3";
import pg from "pg";

const SAMPLE = 20;

// objects: { key, size }[] from the bucket; knownKeys: Set of every key a photo points at.
export function findOrphans(objects, knownKeys) {
  let count = 0;
  let bytes = 0;
  const sample = [];
  for (const o of objects) {
    if (knownKeys.has(o.key)) continue;
    count++;
    bytes += o.size;
    if (sample.length < SAMPLE) sample.push(o.key);
  }
  return { count, bytes, sample };
}

// photos: { id, r2_key_original }[]; bucketKeys: Set of keys in the bucket.
export function missingOriginals(photos, bucketKeys) {
  const ids = photos.filter((p) => !bucketKeys.has(p.r2_key_original)).map((p) => p.id);
  return { count: ids.length, sample: ids.slice(0, SAMPLE) };
}

// Every key a photo points at, all three sizes.
export function knownKeySet(photos) {
  const keys = new Set();
  for (const p of photos) {
    for (const k of [p.r2_key_original, p.r2_key_400, p.r2_key_1200]) if (k) keys.add(k);
  }
  return keys;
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

// Pages through a listing. send(token) gives one ListObjectsV2 response. A
// truncated page without a continuation token throws: a partial listing must
// never be reported as the whole bucket.
export async function listAll(send) {
  const objects = [];
  let token;
  do {
    const res = await send(token);
    for (const o of res.Contents ?? []) {
      if (o.Key !== undefined) objects.push({ key: o.Key, size: o.Size ?? 0 });
    }
    if (res.IsTruncated && !res.NextContinuationToken) {
      throw new Error("the bucket listing is truncated but gave no continuation token");
    }
    token = res.IsTruncated ? res.NextContinuationToken : undefined;
  } while (token);
  return objects;
}

const listBucket = (client, bucket) =>
  listAll((token) => client.send(new ListObjectsV2Command({ Bucket: bucket, ContinuationToken: token })));

function mb(n) {
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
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
  const objects = await listBucket(r2Client(process.env), process.env.R2_BUCKET);
  if (objects.length === 0) fail("the bucket listing is empty; is R2_BUCKET the right bucket?");

  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 15000, statement_timeout: 60000 });
  let photos;
  try {
    ({ rows: photos } = await pool.query("SELECT id, r2_key_original, r2_key_400, r2_key_1200 FROM photos ORDER BY id"));
  } finally {
    await pool.end();
  }

  const known = knownKeySet(photos);
  const bucketKeys = new Set(objects.map((o) => o.key));
  const orphans = findOrphans(objects, known);
  const missing = missingOriginals(photos, bucketKeys);
  const total = objects.reduce((s, o) => s + o.size, 0);

  console.log(`Objects in the bucket: ${objects.length} (${mb(total)})`);
  console.log(`Objects a photo points at: ${objects.filter((o) => known.has(o.key)).length}`);
  console.log(`Orphans: ${orphans.count} (${mb(orphans.bytes)})`);
  for (const k of orphans.sample) console.log(`  orphan: ${k}`);
  if (orphans.count > orphans.sample.length) console.log(`  ... and ${orphans.count - orphans.sample.length} more`);
  console.log(`Photos whose original is missing from the bucket: ${missing.count}`);
  for (const id of missing.sample) console.log(`  missing original: photo ${id}`);
  if (missing.count > missing.sample.length) console.log(`  ... and ${missing.count - missing.sample.length} more`);
  console.log("Report only: nothing was deleted or changed.");
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main().catch((err) => fail(err instanceof Error ? err.message : String(err)));
}
