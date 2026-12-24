// The example must not be able to read or write real data. This walks every import
// from src/app/demo and fails on a module that could: the database, the session,
// the storage, anything server-only, and a server action behind a component that
// is not known to be shut in the example.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();
const rel = (file: string) => path.relative(ROOT, file).replaceAll("\\", "/");
const source = (file: string) => readFileSync(path.join(ROOT, file), "utf8");
const listFiles = (dir: string): string[] =>
  readdirSync(path.join(ROOT, dir), { recursive: true, encoding: "utf8" }).map((f) => `${dir}/${f.replaceAll("\\", "/")}`);
const codeOnly = (code: string) => code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

// "import type" is erased when building. "import { type X }" still loads the module
// (verbatimModuleSyntax), so it counts.
function importsOf(code: string): string[] {
  const out: string[] = [];
  for (const m of codeOnly(code).matchAll(/\b(?:import|export)\s+(type\s+)?([\w*{][^;"']*?)\s*from\s*["']([^"']+)["']/g)) {
    if (!m[1]) out.push(m[3]);
  }
  for (const m of codeOnly(code).matchAll(/\bimport\s*\(?\s*["']([^"']+)["']/g)) out.push(m[1]);
  return out;
}

const isFile = (p: string) => existsSync(p) && statSync(p).isFile();

// A path in the repo, or null for a package.
function resolve(from: string, spec: string): string | null {
  const base = spec.startsWith("@/")
    ? path.join(ROOT, "src", spec.slice(2))
    : spec.startsWith(".")
      ? path.resolve(ROOT, path.dirname(from), spec)
      : null;
  if (base === null) return null;
  const hit = ["", ".ts", ".tsx", ".mjs", "/index.ts", "/index.tsx"].map((end) => base + end).find(isFile);
  if (!hit) throw new Error(`${from}: cannot find ${spec}`);
  return rel(hit);
}

const isAction = (file: string) => file.startsWith("src/actions/");

// Who imports a file, for every file the example reaches. Server actions are
// noted and not entered: the browser only holds a reference to them.
function walk(entries: string[]) {
  const importers = new Map<string, string[]>(entries.map((f) => [f, []]));
  const packages = new Map<string, string[]>();
  const queue = [...entries];
  for (let file = queue.pop(); file; file = queue.pop()) {
    if (isAction(file) || !/\.(ts|tsx|mjs)$/.test(file)) continue;
    for (const spec of importsOf(source(file))) {
      const to = resolve(file, spec);
      const map = to === null ? packages : importers;
      const key = to ?? spec;
      if (to !== null && !importers.has(to)) queue.push(to);
      map.set(key, [...(map.get(key) ?? []), file]);
    }
  }
  return { importers, packages };
}

const ENTRIES = [...listFiles("src/app/demo"), ...listFiles("src/components/demo"), ...listFiles("src/lib/demo")].filter(
  (f) => /\.tsx?$/.test(f) && !f.includes(".test."),
);
const { importers, packages } = walk(ENTRIES);
const reached = [...importers.keys()];

// The look of the stamps: a server-only file because of its size, with no data in it.
const SERVER_ONLY_OK = ["src/lib/passport/stamp-catalog.ts", "src/lib/passport/stamp-source.ts"];

// Every component that imports a server action, with what shuts it in the example.
const SHUT: Record<string, { file: string; proof: RegExp }[]> = {
  "src/components/comments/CommentThread.tsx": [
    { file: "src/components/comments/CommentThread.tsx", proof: /const form = demo \? \(\s*<Button[^>]*onClick=\{demo\.ask\}/ },
    { file: "src/components/comments/CommentThread.tsx", proof: /onClick=\{demo \? demo\.ask : \(\) => setConfirmId/ },
  ],
  "src/components/trip/PhotoDetail.tsx": [
    { file: "src/components/trip/PhotoDetail.tsx", proof: /inDemo \? setAsking\(true\) : setDeleteOpen\(true\)/ },
    { file: "src/components/trip/PhotoDetail.tsx", proof: /ask=\{inDemo \? \(\) => setAsking\(true\) : null\}/ },
  ],
  "src/components/trip/PostcardBack.tsx": [
    { file: "src/components/trip/PostcardBack.tsx", proof: /function openMove\(\) \{\s*if \(ask\) return ask\(\);/ },
    { file: "src/components/trip/PostcardBack.tsx", proof: /if \(ask\) return ask\(\);\s*setCaptionDraft/ },
    { file: "src/components/trip/PostcardBack.tsx", proof: /if \(ask\) return ask\(\);\s*setDateDraft/ },
    { file: "src/components/trip/PostcardBack.tsx", proof: /if \(ask\) return ask\(\);\s*setLocationError/ },
    { file: "src/components/trip/PostcardBack.tsx", proof: /if \(ask\) return ask\(\);\s*setNoteError/ },
    { file: "src/components/trip/PostcardBack.tsx", proof: /onClick=\{ask \?\? \(\(\) => setConfirmId/ },
  ],
  "src/components/vacations/VacationsOverview.tsx": [
    { file: "src/components/vacations/VacationsOverview.tsx", proof: /demo\s*\? \{ onQuickEdit: demo\.ask, onDelete: demo\.ask \}/ },
  ],
  // Outside the app's layout there is no provider, and the hook stops there.
  "src/components/upgrade/useUpgrade.tsx": [
    { file: "src/components/upgrade/useUpgrade.tsx", proof: /if \(!locked\) return false;[\s\S]*void loadFamilyOffer\(limit\)/ },
  ],
  // These three are never mounted here.
  "src/components/vacations/VacationForm.tsx": [
    { file: "src/components/vacations/VacationsOverview.tsx", proof: /creating && !demo && \(\s*<VacationForm/ },
  ],
  "src/components/vacations/QuickEditVacation.tsx": [
    { file: "src/components/vacations/VacationsOverview.tsx", proof: /!demo && \(\s*<QuickEditVacation/ },
  ],
  "src/components/trip/ShareWithPeople.tsx": [
    { file: "src/components/trip/TripHeader.tsx", proof: /sharing\?\.canShare && [\s\S]*<ShareWithPeople/ },
    { file: "src/app/demo/trips/[id]/layout.tsx", proof: /<TripHeader (?![^>]*sharing)/ },
  ],
  // Read-only for the tier "view": no switch, no field, no button.
  "src/components/countries/CountriesView.tsx": [
    { file: "src/lib/demo/views.ts", proof: /mode: "single", person, tier: "view"/ },
    { file: "src/components/countries/CountriesView.tsx", proof: /const editable = tier !== "view"/ },
  ],
};

// A shut component that is mounted from anywhere else would escape its proof.
const ONLY_FROM: Record<string, string[]> = {
  "src/components/trip/PostcardBack.tsx": ["src/components/trip/PhotoDetail.tsx"],
  "src/components/vacations/VacationForm.tsx": ["src/components/vacations/VacationsOverview.tsx"],
  "src/components/vacations/QuickEditVacation.tsx": ["src/components/vacations/VacationsOverview.tsx"],
  "src/components/trip/ShareWithPeople.tsx": ["src/components/trip/TripHeader.tsx"],
};

// Every file that talks to the server by itself, and why it is harmless here.
const TALKS: Record<string, string> = {
  "src/lib/img-url.ts": "example photos are files in public/demo-photos (ids.test.ts)",
  "src/lib/passport/report.ts": "reports nothing on /demo (checked below)",
  "src/components/trip/SavePhotoButton.tsx": "hidden in the example (checked below)",
  "src/components/demo/signup-state.ts": "asks /signup/state whether sign-up is open",
  "src/lib/use-app-version-gate.ts": "asks /version.json which build is live",
  "src/lib/app-shell.ts": "only holds the address of a sign-in link, requests nothing",
  "src/components/globe/flight/assets.ts": "reads the flight's picture files, the fixed list in flight-files.ts",
  "src/components/cast/CastProvider.tsx": "the provider that asks is never mounted here (checked below)",
};

describe("what the example can reach", () => {
  it("walks the real tree", () => {
    for (const file of ["src/components/trip/PostcardBack.tsx", "src/components/globe/GlobeOfMemories.tsx", "src/lib/demo/data.ts"]) {
      expect(reached).toContain(file);
    }
  });

  it("never the database, the session, the storage or another page", () => {
    const forbidden = /^src\/(db\/|app\/(?!demo\/)|lib\/(access|auth|auth-client|session|r2|email)\.ts$)/;
    expect(reached.filter((f) => forbidden.test(f)).map((f) => [f, importers.get(f)])).toEqual([]);
    const pkg = /^(pg|drizzle-orm|better-auth|@better-auth|@aws-sdk|web-push|next\/(headers|server|cache))(\/|$)/;
    expect([...packages].filter(([name]) => pkg.test(name))).toEqual([]);
  });

  it("nothing server-only but the look of the stamps", () => {
    expect((packages.get("server-only") ?? []).filter((f) => !SERVER_ONLY_OK.includes(f))).toEqual([]);
  });

  it("no server action except behind a component that is shut", () => {
    const users = [...new Set(reached.filter(isAction).flatMap((a) => importers.get(a)!))];
    expect(users.filter((f) => !(f in SHUT))).toEqual([]);
    for (const user of users) {
      for (const { file, proof } of SHUT[user]) expect(source(file), `${user} in ${file}`).toMatch(proof);
      if (ONLY_FROM[user]) expect(importers.get(user), user).toEqual(ONLY_FROM[user]);
    }
  });

  it("no request of its own, except the known ones", () => {
    const talks = reached.filter((f) => /\.(ts|tsx|mjs)$/.test(f) && !isAction(f) && /\bfetch\(|["'`]\/api\//.test(codeOnly(source(f))));
    expect(talks.filter((f) => !(f in TALKS))).toEqual([]);
    expect(source("src/lib/passport/report.ts")).toMatch(/if \(\/\^\\\/demo[^\n]*test\(window\.location\.pathname\)\) return;/);
    expect(source("src/components/trip/SavePhotoButton.tsx")).toMatch(/if \(inDemo\) return null;/);
  });

  it("has nothing locked", () => {
    expect(ENTRIES.filter((f) => /<UpgradeProvider/.test(source(f)))).toEqual([]);
  });

  it("does not mount casting", () => {
    expect(ENTRIES.filter((f) => /<CastProvider/.test(source(f)))).toEqual([]);
  });
});

describe("importsOf", () => {
  it("sees every kind of import and skips erased ones", () => {
    expect(
      importsOf(`import a from "a";
import { b, type B } from "b";
import type { C } from "c";
import { type D } from "d";
import "e";
export { f } from "f";
const g = dynamic(() => import("g"));
// import h from "h";
import {
  i,
} from "i";`).sort(),
    ).toEqual(["a", "b", "d", "e", "f", "g", "i"]);
  });
});
