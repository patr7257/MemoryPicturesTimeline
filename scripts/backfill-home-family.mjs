#!/usr/bin/env node
// Places each vacation that has no home family in the one family all its tagged
// people share. A vacation with no people, no shared family or several shared
// families is listed with its reason and left alone. Dry run by default.
// Run from the repo root: pnpm backfill:home-family   (node --import tsx scripts/backfill-home-family.mjs)
//   BACKFILL_HOME_FAMILY_APPLY=1  write the family ids (asks first when a terminal is attached)
// Needs DATABASE_URL in .env. The planner is TypeScript, so it runs under tsx.
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import { pathToFileURL } from "node:url";
import pg from "pg";

export function applyRequested(env) {
  return env.BACKFILL_HOME_FAMILY_APPLY === "1";
}

export function summaryLine(placed, unclear) {
  return `${placed} vacations placed, ${unclear} unclear`;
}

export function unclearLine(title, reason) {
  return `${title}: ${reason}`;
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
  const { planHomeFamilies } = await import("../src/lib/home-family.ts");

  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 15000, statement_timeout: 60000 });
  try {
    const tripsRes = await pool.query("SELECT id, title FROM trips WHERE family_id IS NULL ORDER BY start_date, id");
    if (tripsRes.rows.length === 0) fail("checked 0 vacations without a home family; is DATABASE_URL the right database?");
    const ids = tripsRes.rows.map((t) => t.id);
    const peopleRes = await pool.query("SELECT trip_id, person_id FROM trip_people WHERE trip_id = ANY($1)", [ids]);
    const famRes = await pool.query("SELECT family_id, person_id FROM family_people");

    const byTrip = new Map(ids.map((id) => [id, []]));
    for (const r of peopleRes.rows) byTrip.get(r.trip_id).push(r.person_id);
    const familiesByPerson = new Map();
    for (const r of famRes.rows) {
      if (!familiesByPerson.has(r.person_id)) familiesByPerson.set(r.person_id, []);
      familiesByPerson.get(r.person_id).push(r.family_id);
    }

    const plan = planHomeFamilies(ids.map((id) => ({ tripId: id, personIds: byTrip.get(id) })), familiesByPerson);
    const titles = new Map(tripsRes.rows.map((t) => [t.id, t.title]));
    console.log(summaryLine(plan.place.length, plan.unclear.length));
    for (const u of plan.unclear) console.log(`  ${unclearLine(titles.get(u.tripId), u.reason)}`);
    if (plan.place.length === 0) return;
    if (!apply) return console.log("Dry run only. Set BACKFILL_HOME_FAMILY_APPLY=1 to write.");
    if (!(await confirm(`Place ${plan.place.length} vacations in their home family?`))) fail("nothing written, you said no.");

    const client = await pool.connect();
    let changed = 0;
    try {
      await client.query("BEGIN");
      for (const p of plan.place) {
        const res = await client.query("UPDATE trips SET family_id = $1 WHERE id = $2 AND family_id IS NULL", [p.familyId, p.tripId]);
        changed += res.rowCount ?? 0;
      }
      await client.query("COMMIT");
    } catch (err) {
      await client.query("ROLLBACK").catch(() => {});
      throw err;
    } finally {
      client.release();
    }
    console.log(`Placed ${changed} vacations.`);
  } finally {
    await pool.end();
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main().catch((err) => fail(err instanceof Error ? err.message : String(err)));
}
