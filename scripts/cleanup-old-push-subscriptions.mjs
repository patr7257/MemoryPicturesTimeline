#!/usr/bin/env node
// One-time cleanup: deletes the notification subscriptions made on the old
// address, which give people every notification twice. Dry run by default:
// prints how many per user (short ids), never an endpoint or a key.
// Run from the repo root: pnpm cleanup:old-push   (node scripts/cleanup-old-push-subscriptions.mjs)
//   CLEANUP_OLD_PUSH_APPLY=1  delete them (asks first when a terminal is attached).
//                             Safe to run twice: the second run finds nothing.
// Needs DATABASE_URL in .env.
//
// Which rows: created AND last updated before the move. A browser subscription
// belongs to one address, so the new address never renews an old row: a device
// that moved has a second row. Pages post their subscription again whenever they
// are opened, which sets updated_at. A row created before the move but updated
// after it is therefore still in use (made on the new address before the move
// was final, or by an old page still open). It is kept and counted.
// Only for users who also have a subscription from after the move: someone who
// has not opened the new address yet has just the old row, and would silently
// get no notifications at all. Those rows stay; run this again later.
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import { pathToFileURL } from "node:url";
import pg from "pg";

// UTC. Both columns are timestamps without a time zone that hold UTC: created_at
// is now() in the database's own zone (checked below), updated_at is written by
// drizzle as UTC. Compared as such, so no session or PC time zone takes part.
export const MOVED_AT = "2026-12-23 12:16:00";

export const MOVED_SQL =
  "EXISTS (SELECT 1 FROM push_subscriptions n WHERE n.user_id = o.user_id AND (n.created_at >= $1::timestamp OR n.updated_at >= $1::timestamp))";
export const LIST_SQL = `SELECT o.user_id, o.updated_at < $1::timestamp AS stale, ${MOVED_SQL} AS moved FROM push_subscriptions o WHERE o.created_at < $1::timestamp`;
export const DELETE_SQL = `DELETE FROM push_subscriptions o WHERE o.created_at < $1::timestamp AND o.updated_at < $1::timestamp AND ${MOVED_SQL}`;

export function applyRequested(env) {
  return env.CLEANUP_OLD_PUSH_APPLY === "1";
}

export function isUtc(zone) {
  return ["UTC", "GMT", "Etc/UTC", "Etc/GMT"].includes(zone);
}

// Rows per user, the users with the most first.
function perUser(rows) {
  const counts = new Map();
  for (const r of rows) counts.set(r.user_id, (counts.get(r.user_id) ?? 0) + 1);
  const users = [...counts].map(([id, count]) => ({ id: id.slice(0, 6), count }));
  return users.sort((a, b) => b.count - a.count || (a.id < b.id ? -1 : 1));
}

// rows: { user_id, stale, moved }. users: what goes. onlyOld: users who would be
// left with nothing, so theirs stays.
export function plan(rows) {
  const stale = rows.filter((r) => r.stale);
  const doomed = stale.filter((r) => r.moved);
  return {
    total: doomed.length,
    renewed: rows.length - stale.length,
    onlyOld: perUser(stale.filter((r) => !r.moved)),
    users: perUser(doomed),
  };
}

// Deletes in one transaction and takes it back when the number is not the one
// that was counted (and shown) before.
export async function deleteExactly(query, expected) {
  await query("BEGIN");
  try {
    const deleted = (await query(DELETE_SQL, [MOVED_AT])).rowCount;
    if (deleted !== expected) {
      throw new Error(`counted ${expected} subscriptions but would delete ${deleted}; nothing deleted, run it again`);
    }
    await query("COMMIT");
    return deleted;
  } catch (err) {
    await query("ROLLBACK");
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
  const apply = applyRequested(process.env);

  // One client, not a pool: the transaction needs a single connection.
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 15000, statement_timeout: 60000 });
  await client.connect();
  try {
    const zone = (await client.query("SHOW TimeZone")).rows[0].TimeZone;
    if (!isUtc(zone)) throw new Error(`the database writes created_at in ${zone}, not UTC; the cutoff would be wrong`);

    const { total, renewed, onlyOld, users } = plan((await client.query(LIST_SQL, [MOVED_AT])).rows);
    console.log(`Made before ${MOVED_AT} UTC: ${total} to delete, ${renewed} kept because they were renewed since.`);
    for (const u of users) console.log(`  user ${u.id}: ${u.count}`);
    console.log(`Kept for ${onlyOld.length} users who have nothing from the new address yet.`);
    for (const u of onlyOld) console.log(`  user ${u.id}: ${u.count}`);
    if (total === 0) {
      console.log("Nothing to delete.");
      return;
    }
    if (!apply) {
      console.log("Dry run only. Set CLEANUP_OLD_PUSH_APPLY=1 to delete.");
      return;
    }
    if (!(await confirm(`Delete these ${total} subscriptions?`))) throw new Error("nothing deleted, you said no.");
    console.log(`Deleted ${await deleteExactly((sql, args) => client.query(sql, args), total)} subscriptions.`);
  } finally {
    await client.end();
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main().catch((err) => fail(err instanceof Error ? err.message : String(err)));
}
