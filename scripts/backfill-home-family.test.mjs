import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { applyRequested, summaryLine, unclearLine } from "./backfill-home-family.mjs";

const SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), "backfill-home-family.mjs");
const tmp = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));

test("apply only for BACKFILL_HOME_FAMILY_APPLY=1", () => {
  assert.equal(applyRequested({}), false);
  assert.equal(applyRequested({ BACKFILL_HOME_FAMILY_APPLY: "1" }), true);
  assert.equal(applyRequested({ BACKFILL_HOME_FAMILY_APPLY: "true" }), false);
});

test("line formatters", () => {
  assert.equal(summaryLine(12, 3), "12 vacations placed, 3 unclear");
  assert.equal(unclearLine("Italy 2019", "no shared family"), "Italy 2019: no shared family");
});

test("refuses without DATABASE_URL, exits 1 and never waits for input", () => {
  const env = { ...process.env };
  delete env.DATABASE_URL;
  delete env.BACKFILL_HOME_FAMILY_APPLY;
  const r = spawnSync(process.execPath, [SCRIPT], { cwd: tmp("home-family-"), env, encoding: "utf8", input: "", timeout: 20000 });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /DATABASE_URL is not set/);
});
