import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { DELETE_SQL, LIST_SQL, MOVED_AT, MOVED_SQL, applyRequested, deleteExactly, isUtc, plan } from "./cleanup-old-push-subscriptions.mjs";

const SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), "cleanup-old-push-subscriptions.mjs");

test("apply only for CLEANUP_OLD_PUSH_APPLY=1", () => {
  assert.equal(applyRequested({}), false);
  assert.equal(applyRequested({ CLEANUP_OLD_PUSH_APPLY: "1" }), true);
  assert.equal(applyRequested({ CLEANUP_OLD_PUSH_APPLY: "yes" }), false);
});

test("only a database that writes UTC is accepted", () => {
  assert.equal(isUtc("GMT"), true);
  assert.equal(isUtc("UTC"), true);
  assert.equal(isUtc("Europe/Copenhagen"), false);
});

test("the plan counts stale rows per shortened user, and keeps renewed ones and a user's only ones", () => {
  const rows = [
    { user_id: "aaaaaaaa1", stale: true, moved: true },
    { user_id: "bbbbbbbb2", stale: true, moved: true },
    { user_id: "bbbbbbbb2", stale: true, moved: true },
    { user_id: "aaaaaaaa1", stale: false, moved: true },
    { user_id: "cccccccc3", stale: true, moved: false },
    { user_id: "cccccccc3", stale: true, moved: false },
  ];
  assert.deepEqual(plan(rows), {
    total: 3,
    renewed: 1,
    onlyOld: [{ id: "cccccc", count: 2 }],
    users: [
      { id: "bbbbbb", count: 2 },
      { id: "aaaaaa", count: 1 },
    ],
  });
  assert.deepEqual(plan([]), { total: 0, renewed: 0, onlyOld: [], users: [] });
});

test("both statements use the same cutoff, zone-less, and never read an endpoint or a key", () => {
  assert.equal(MOVED_AT, "2026-12-23 12:16:00");
  assert.match(DELETE_SQL, /WHERE o\.created_at < \$1::timestamp AND o\.updated_at < \$1::timestamp AND EXISTS/);
  assert.match(LIST_SQL, /o\.updated_at < \$1::timestamp AS stale, EXISTS .* WHERE o\.created_at < \$1::timestamp$/);
  // The same question in both: has this user a subscription on the new address?
  for (const sql of [DELETE_SQL, LIST_SQL]) assert.ok(sql.includes(MOVED_SQL));
  assert.match(MOVED_SQL, /n\.user_id = o\.user_id AND \(n\.created_at >= \$1::timestamp OR n\.updated_at >= \$1::timestamp\)/);
  for (const sql of [DELETE_SQL, LIST_SQL]) assert.doesNotMatch(sql, /endpoint|p256dh|auth|\*/);
});

function fakeDb(rowCount) {
  const ran = [];
  const query = async (sql, args) => {
    ran.push(sql.split(" ")[0]);
    if (!sql.startsWith("DELETE")) return {};
    assert.deepEqual(args, [MOVED_AT]);
    if (rowCount instanceof Error) throw rowCount;
    return { rowCount };
  };
  return { ran, query };
}

test("deletes when the number is the one counted", async () => {
  const db = fakeDb(3);
  assert.equal(await deleteExactly(db.query, 3), 3);
  assert.deepEqual(db.ran, ["BEGIN", "DELETE", "COMMIT"]);
});

test("takes the delete back when the number differs, or when it fails", async () => {
  for (const [result, error] of [[4, /counted 3 .* would delete 4/], [2, /would delete 2/], [new Error("boom"), /boom/]]) {
    const db = fakeDb(result);
    await assert.rejects(deleteExactly(db.query, 3), error);
    assert.deepEqual(db.ran, ["BEGIN", "DELETE", "ROLLBACK"]);
  }
});

test("refuses without DATABASE_URL, exits 1 and never waits for input", () => {
  const env = { ...process.env };
  delete env.DATABASE_URL;
  delete env.CLEANUP_OLD_PUSH_APPLY;
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "push-"));
  const r = spawnSync(process.execPath, [SCRIPT], { cwd, env, encoding: "utf8", input: "", timeout: 20000 });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /DATABASE_URL is not set/);
});
