import { test } from "node:test";
import assert from "node:assert/strict";
import { findOrphans, knownKeySet, listAll, missingOriginals } from "./storage-audit.mjs";

const obj = (key, size = 10) => ({ key, size });

test("no orphans when every object is known", () => {
  const r = findOrphans([obj("a"), obj("b")], new Set(["a", "b"]));
  assert.deepEqual(r, { count: 0, bytes: 0, sample: [] });
});

test("orphans are counted and their sizes summed", () => {
  const r = findOrphans([obj("a", 5), obj("x", 7), obj("y", 100)], new Set(["a"]));
  assert.deepEqual(r, { count: 2, bytes: 107, sample: ["x", "y"] });
});

test("the sample is capped at 20 but the count is not", () => {
  const objects = Array.from({ length: 25 }, (_, i) => obj(`o${i}`, 1));
  const r = findOrphans(objects, new Set());
  assert.equal(r.count, 25);
  assert.equal(r.bytes, 25);
  assert.equal(r.sample.length, 20);
  assert.equal(r.sample[0], "o0");
});

test("a known key that is not in the bucket is not an orphan", () => {
  const r = findOrphans([obj("a")], new Set(["a", "gone"]));
  assert.equal(r.count, 0);
});

test("knownKeySet holds all three keys and skips empty ones", () => {
  const keys = knownKeySet([{ id: "1", r2_key_original: "o", r2_key_400: "s", r2_key_1200: null }]);
  assert.deepEqual([...keys].sort(), ["o", "s"]);
});

test("missingOriginals lists photo ids whose original is absent, capped at 20", () => {
  const photos = Array.from({ length: 25 }, (_, i) => ({ id: `p${i}`, r2_key_original: `k${i}` }));
  const r = missingOriginals([...photos, { id: "ok", r2_key_original: "here" }], new Set(["here"]));
  assert.equal(r.count, 25);
  assert.equal(r.sample.length, 20);
  assert.equal(r.sample[0], "p0");
});

test("listAll concatenates pages and passes the continuation token on", async () => {
  const tokens = [];
  const pages = [
    { Contents: [{ Key: "a", Size: 1 }], IsTruncated: true, NextContinuationToken: "t1" },
    { Contents: [{ Key: "b", Size: 2 }], IsTruncated: false },
  ];
  const objects = await listAll(async (token) => {
    tokens.push(token);
    return pages[tokens.length - 1];
  });
  assert.deepEqual(objects, [{ key: "a", size: 1 }, { key: "b", size: 2 }]);
  assert.deepEqual(tokens, [undefined, "t1"]);
});

test("listAll throws on a truncated page without a token", async () => {
  await assert.rejects(
    listAll(async () => ({ Contents: [{ Key: "a", Size: 1 }], IsTruncated: true })),
    /continuation token/,
  );
});
