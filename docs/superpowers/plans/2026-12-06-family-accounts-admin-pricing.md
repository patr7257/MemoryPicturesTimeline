# Family Accounts, Admin and Pricing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give every vacation a home family and every photo a stored size, limit uploads by a family plan, and show it all on `/admin` and `/pricing`.

**Architecture:** Pure decision modules (`plans.ts`, `home-family.ts`, `quota.ts`, `admin-stats.ts`) hold every rule and are unit tested; thin server-only query files load facts in SQL; server actions and routes start from `getViewer()` and return `{ ok, error }`. One additive Drizzle migration.

**Tech Stack:** Next.js 16 app router, React 19, Drizzle with Postgres (Neon), Vitest, Cloudflare R2 through the AWS S3 SDK, Tailwind v4.

**Spec:** `docs/superpowers/specs/2026-12-06-ios-shell-and-family-accounts-design.md`

## Global Constraints

- Local dev and production share one database. The migration is additive (nullable columns, one default), so it is safe under the old code, but applying it changes production: ask Patrick for a go-ahead before `pnpm db:migrate` and before any script run with an `_APPLY=1` flag.
- Push to `main` deploys production. Work on branch `feat/family-accounts`; open the pull request as draft.
- Every page, action and route starts from `getViewer()` / `getViewerOrNull()`. Admin reads and writes start from `getAdminOrNull()` and give a non-admin nothing.
- Server actions return `{ ok, error }` (`src/lib/action-result.ts`), never throw a message.
- Never use an em dash or en dash anywhere. UI copy says "vacation"; code says `trip`.
- No `Math.random()` in render paths. `three` and MapLibre stay out of first-load bundles.
- Tests and type-checks run one at a time through `node ~/.claude/scripts/verify-locked.mjs` with `ZRM_VERIFY_COMMAND` set. Scoped runs per task (`pnpm exec vitest run <file>`), the full `pnpm verify` once at the end.
- After adding a route run `pnpm exec next typegen` before `pnpm check-types`.
- Plan numbers, verbatim: Free 2 GB, 0 kr. Plus 50 GB, 19 kr a month. Max 500 GB, 59 kr a month. Founder no limit, not for sale. Yearly prices not set. At most 8 people in a family. Placeholder notice links issue #18.
- No git attribution lines. Commit only the files of the task.

## Review Focus

1. A photo with null `bytes` in a family being moved off Founder: the move must be refused (Task 8 test).
2. A vacation with null `family_id` receiving an upload: not limited, never a crash (Task 7 test).
3. A member in two families creating a vacation for a family they are not in: refused, nothing written (Task 3 test).
4. A non-admin calling an admin action or opening `/admin` directly: refusal value, 404, no numbers (Task 8 tests).
5. A client declaring a small size at presign and sending a larger file: the signed content length makes R2 refuse it, and finalize rechecks with the true size (Task 7 test on the finalize decision).

---

### Task 1: Plans config

**Files:** Create `src/lib/plans.ts`, `src/lib/plans.test.ts`.

**Interfaces, produces:**

```ts
export type PlanId = "free" | "plus" | "max" | "founder";
export type Plan = { id: PlanId; name: string; storageBytes: number | null; monthlyDkk: number | null; yearlyDkk: number | null; forSale: boolean };
export const GB = 1024 ** 3;
export const PLANS: Record<PlanId, Plan>;
export const PLANS_FOR_SALE: readonly Plan[]; // free, plus, max in that order
export const PLANS_VERIFIED = false;
export const PRICING_ISSUE_URL = "https://github.com/patr7257/MemoryPicturesTimeline/issues/18";
export const MAX_FAMILY_PEOPLE = 8;
export const R2_USD_PER_GB_MONTH = 0.015;
export function isPlanId(v: unknown): v is PlanId;
export function planOf(id: string | null | undefined): Plan; // unknown id reads as free
export function formatBytes(n: number): string; // "0 B", "512 MB", "1.9 GB", one decimal from GB up
```

- [ ] Write the failing tests: `PLANS.free.storageBytes === 2 * GB`, `PLANS.plus` is 50 GB and 19, `PLANS.max` is 500 GB and 59, `PLANS.founder.storageBytes === null` and `forSale === false`, yearly prices are null, `planOf("nonsense").id === "free"`, `formatBytes(2040109466) === "1.9 GB"`, `formatBytes(0) === "0 B"`, `MAX_FAMILY_PEOPLE === 8`.
- [ ] Run `pnpm exec vitest run src/lib/plans.test.ts`, expect a failure on the missing module.
- [ ] Implement, rerun, expect pass. Commit `feat: plan config`.

### Task 2: Schema and migration

**Files:** Modify `src/db/schema.ts`; generated `drizzle/0007_*.sql` and `drizzle/meta`.

- [ ] Add `families.plan` (`text("plan").notNull().default("free")`), `trips.familyId` (`uuid("family_id").references(() => families.id, { onDelete: "restrict" })`, nullable), `photos.bytes` (`bigint("bytes", { mode: "number" })`, nullable), each with a comment in the file's style.
- [ ] `pnpm db:generate`. Append to the generated SQL, after the `ADD COLUMN` for plan: `UPDATE "families" SET "plan" = 'founder';` and read the whole file back.
- [ ] `pnpm check-types` passes.
- [ ] STOP: ask Patrick for the go-ahead to run `pnpm db:migrate` (production database). After it, confirm with a read-only query that the three columns exist and every family row has plan `founder`.
- [ ] Commit `feat: home family, plan and photo size columns`.

### Task 3: Home family rules

**Files:** Create `src/lib/home-family.ts`, `src/lib/home-family.test.ts`.

**Interfaces, produces:**

```ts
import type { Viewer } from "@/lib/access-policy";
// Super admin: any family. Member: only a family in viewer.familyIds.
export function canPickHomeFamily(v: Viewer, familyId: string): boolean;
export const NO_FAMILY = "Ask an admin to add you to a family before you create a vacation";
export const NOT_YOUR_FAMILY = "Pick one of your own families";
// Backfill planner. A vacation whose tagged people all share exactly one family goes there.
export type HomeFamilyPlan = { place: { tripId: string; familyId: string }[]; unclear: { tripId: string; reason: "no people" | "no shared family" | "several shared families" }[] };
export function planHomeFamilies(trips: { tripId: string; personIds: string[] }[], familiesByPerson: Map<string, string[]>): HomeFamilyPlan;
// 8 people rule: adding is refused when it would exceed the cap; a family already above it may only shrink.
export function familyChangeAllowed(currentIds: readonly string[], nextIds: readonly string[], max?: number): boolean;
```

- [ ] Failing tests: member with `familyIds: ["a"]` may pick `a`, not `b`; super admin may pick `b`; member with no families may pick nothing. Planner: two people both in `a` only gives `place`; people sharing `a` and `b` gives `several shared families`; people with no common family gives `no shared family`; no tagged people gives `no people`. `familyChangeAllowed`: 8 to 9 false; 7 to 8 true; 10 to 9 true; 10 to 10 with one swapped false (an addition); 10 to 10 unchanged true.
- [ ] Run, fail, implement, pass. Commit `feat: home family rules`.

### Task 4: Home family in the vacation and family actions

**Files:** Modify `src/actions/trips.ts`, `src/actions/family.ts`, the new-vacation and edit forms (`src/components/trip/EditTripForm.tsx` and the create form that renders `PeoplePicker` with `families`; find it with `rg -l "createTrip(" src`), `src/lib/share-rules.ts` only if a pure decision belongs there. Tests beside the pure code.

**Interfaces, consumes:** Task 3. **Produces:** `CreateTripInput.familyId: string` (required); `UpdateTripInput.familyId?: string`.

- [ ] `createTrip`: refuse with `NO_FAMILY` when a member has no families, with `NOT_YOUR_FAMILY` when `canPickHomeFamily` is false or the id is not a uuid or the family does not exist; write `familyId` in the insert. Nothing is written on refusal.
- [ ] `updateTrip`: when `familyId` is given, same check after `requireManagedTrip`. It throws `AccessError` like the rest of that function does today.
- [ ] Forms: the family chosen before "Who was here" is submitted as `familyId`. With one family it is preselected. The edit form shows the home family as a select of the viewer's families (`getViewerFamilies`); a current home family outside them is shown as its name, read-only, for a member.
- [ ] `deleteFamily`: refuse with "Move or delete this family's vacations first" when any trip has it as home (check before the delete; also map Postgres code `23503` to the same text).
- [ ] `setFamilyPeople`, `setPersonFamilies`, `addPerson`: refuse with "A family can have at most 8 people" when `familyChangeAllowed` is false for any affected family. Read the current ids inside the same transaction.
- [ ] Add the decision tests that are pure (they live in Task 3's file if nothing new is pure here). Run the touched test files and `pnpm check-types`.
- [ ] Commit `feat: vacations get a home family, families hold at most 8 people`.

### Task 5: Photo sizes

**Files:** Modify `src/app/api/upload/finalize/route.ts`, `src/actions/trips.ts` (`deleteTrip`), `src/lib/r2.ts`; create `scripts/backfill-photo-bytes.mjs`, `scripts/backfill-photo-bytes.test.mjs`; modify `package.json` (script `backfill:photo-bytes`).

**Interfaces, produces:** `export async function objectSize(key: string): Promise<number | null>` in `r2.ts` (HEAD; null when the object is missing, throws on other errors). In the script: `export function applyRequested(env)` (`BACKFILL_PHOTO_BYTES_APPLY === "1"`), `export function sumSizes(sizes: (number | null)[]): number | null` (null when any is null).

- [ ] Finalize stores `bytes: original.length + processed.thumb400.length + processed.thumb1200.length`.
- [ ] `deleteTrip`: read the three keys of every photo of the trip before the delete, delete the row, then delete the objects in batches of 1000, best effort, logging the trip id only. Follow `deletePhoto` and the batch constant in `src/actions/family.ts`. Replace the "become orphans" comment.
- [ ] Script, same shape as `scripts/backfill-visited.mjs` (dry run by default, confirm on a terminal, `FAILED:` exits 1, fails when it checked 0 photos): for each photo with null bytes HEAD its three keys, report photos with a missing object by id and skip them, write the sum only with the apply flag. R2 client built from the same env keys `src/lib/r2.ts` reads. Test twin covers `applyRequested` and `sumSizes`.
- [ ] `pnpm test:scripts` and `pnpm check-types` pass. Run the script as a dry run and paste its summary line into the task report.
- [ ] Commit `feat: store photo sizes, delete stored files with a vacation`.

### Task 6: Place existing vacations

**Files:** Create `scripts/backfill-home-family.mjs`, `scripts/backfill-home-family.test.mjs`; modify `package.json` (script `backfill:home-family`, run with `node --import tsx`).

- [ ] The script loads trips with null `family_id`, their tagged people and `family_people`, calls `planHomeFamilies` (imported from `../src/lib/home-family.ts`), prints "N vacations placed, M unclear" and each unclear vacation's title with its reason, and writes only with `BACKFILL_HOME_FAMILY_APPLY=1`. Test twin: `applyRequested` and the line formatter.
- [ ] Dry run, paste the summary. Commit `feat: script that places vacations in their home family`.

### Task 7: Usage and the storage limit

**Files:** Create `src/lib/quota.ts`, `src/lib/quota.test.ts`, `src/lib/usage-queries.ts`; modify `src/app/api/upload/presign/route.ts`, `src/app/api/upload/finalize/route.ts`, `src/lib/r2.ts`, `src/components/upload/UploadForm.tsx`.

**Interfaces, produces:**

```ts
// quota.ts (pure)
export const STORAGE_FULL = "This family's storage is full. Nothing is lost, but new photos need a bigger plan.";
export type QuotaFacts = { planId: string; usedBytes: number } | null; // null: unplaced vacation or sort later
export function uploadAllowed(facts: QuotaFacts, incomingBytes: number): boolean; // null facts and a plan without a limit are always allowed
export function isOverLimit(planId: string, usedBytes: number): boolean;
// usage-queries.ts (server-only)
export async function familyUsage(familyIds: readonly string[]): Promise<Map<string, { usedBytes: number; photos: number; unmeasured: number }>>;
export async function quotaFactsForTrip(tripId: string): Promise<QuotaFacts>;
// r2.ts
export async function presignPut(key: string, contentType: string, contentLength: number): Promise<string>;
```

- [ ] Failing tests for `quota.ts`: null facts allowed; founder with any usage allowed; free at 2 GB minus 1 byte plus 2 bytes refused; free at exactly the limit after the upload allowed; unknown plan id treated as free; `isOverLimit("free", 2 * GB + 1)` true.
- [ ] Implement `quota.ts`; `usage-queries.ts` sums `coalesce(photos.bytes, 0)` grouped by `trips.family_id`.
- [ ] Presign: body gains `tripId?: string` and `sortLater?: boolean`, parsed with the existing `parseUploadTarget`. For a vacation: `findVisibleTrip` (404 as finalize does), then refuse with status 413 and `STORAGE_FULL` when `uploadAllowed` is false. Sign with `ContentLength: body.size`. Check in the AWS SDK presigner docs that `content-length` ends up in the signed headers; if it does not by default, pass `signableHeaders: new Set(["content-length"])`.
- [ ] `UploadForm` sends the same target fields to presign that it sends to finalize.
- [ ] Finalize: after loading the original, when `uploadAllowed(facts, original.length)` is false, delete the original and answer 413 with `STORAGE_FULL`. The idempotent "existing row" branch stays first.
- [ ] Break test: temporarily make `uploadAllowed` return true always, watch the refusal test fail, restore.
- [ ] Run the test file and `pnpm check-types`. Commit `feat: a family's plan limits its uploads`.

### Task 8: `/admin`

**Files:** Create `src/lib/admin-stats.ts`, `src/lib/admin-stats.test.ts`, `src/lib/admin-queries.ts`, `src/actions/admin.ts`, `src/app/(app)/admin/page.tsx`, components under `src/components/admin/`; modify `src/lib/nav.ts`, `src/lib/nav.test.ts`, `src/components/site/AppNav.tsx`.

**Interfaces, produces:**

```ts
// admin-stats.ts (pure)
export type FamilyRow = { id: string; name: string; planId: PlanId; people: number; logins: number; vacations: number; photos: number; usedBytes: number; unmeasured: number; lastUploadAt: Date | null };
export type FamilyView = FamilyRow & { limitBytes: number | null; fraction: number | null; overLimit: boolean; overPeople: boolean };
export function toFamilyView(row: FamilyRow): FamilyView;
export function monthlyStorageCostDkk(totalBytes: number, usdToDkk: number): number;
export function weekStartCopenhagen(d: Date): string; // yyyy-mm-dd of the Monday, Europe/Copenhagen
export function lastWeeks(now: Date, n: number): string[]; // newest last
export type PlanChange = { ok: true; warning: string | null } | { ok: false; error: string };
export function decidePlanChange(row: Pick<FamilyRow, "planId" | "usedBytes" | "unmeasured">, next: PlanId): PlanChange;
// admin-queries.ts (server-only; each returns null unless the viewer is a super admin)
export async function getAdminOverview(viewer: Viewer): Promise<AdminOverview | null>;
// actions/admin.ts
export async function setFamilyPlan(familyId: string, planId: string): Promise<ActionResult<{ warning: string | null }>>;
export async function setTripHomeFamily(tripId: string, familyId: string): Promise<ActionResult>;
```

`AdminOverview` holds: totals (families, people, logins, vacations, photos, bytes), `families: FamilyRow[]`, attention (unplaced vacations with id, title, start date; unmeasured photo count; unsorted photos per uploader with count and bytes; members with no session ever), activity per week for 12 weeks (photos added, vacations created, notes, distinct users with a session created that week), push subscription count.

- [ ] Failing tests: `toFamilyView` for a free family at 1.9 of 2 GB gives fraction 0.95 and not over; founder gives `limitBytes` null and fraction null; 9 people gives `overPeople`. `decidePlanChange` from founder with `unmeasured: 3` is refused with "Measure this family's photos first (pnpm backfill:photo-bytes)"; to a plan below usage is ok with a warning naming the plan and the usage; same plan is ok with no warning. `weekStartCopenhagen(new Date("2026-12-06T23:30:00Z"))` is `"2026-12-07"` (it is already Monday in Copenhagen) and `new Date("2026-12-06T22:30:00Z")` is `"2026-11-30"`. `lastWeeks` returns 12 distinct Mondays ending with the current one. Nav: the admin tab is present only for role `super_admin`.
- [ ] Implement the pure module, then the queries (grouped SQL, no per-family loops), then the actions (`getAdminOrNull()` first, refusal text "Only a super admin can do this"; `setFamilyPlan` validates with `isPlanId` and `decidePlanChange`).
- [ ] Page: `notFound()` unless super admin. Sections in the spec's order: notice while `PLANS_VERIFIED` is false (links `PRICING_ISSUE_URL`), totals, families table (plan as a select, people as "6 / 8", storage as text plus a bar), needs attention (each unplaced vacation with a family select), activity table. Dates through `Intl.DateTimeFormat` with `timeZone: "Europe/Copenhagen"`. Load the `frontend-ui-patterns` skill for the data table and select rules before writing the components.
- [ ] Nav: `NavSection` and `NAV_TABS` gain `admin` (`/admin`, label "Admin"); `AppNav` renders it only for super admins and only in the desktop bar.
- [ ] `pnpm exec next typegen`, the two test files, `pnpm check-types`. Drive the page once in `pnpm dev` headless: an HTTP request with no session answers the login redirect, and the page renders for a signed-in super admin only if a session is available to the executor; otherwise ask Patrick to open `/admin`.
- [ ] Commit `feat: admin page with usage and storage per family`.

### Task 9: Storage line on `/family`

**Files:** Modify `src/app/(app)/family/page.tsx` and the family card component under `src/components/family/`.

- [ ] For each family from `getViewerFamilies(viewer)` show "1.9 GB of 2 GB" with a bar, or "29.8 GB, no limit", from `familyUsage` and `toFamilyView`. Only the viewer's families are queried. Commit `feat: a family sees its storage`.

### Task 10: `/pricing`

**Files:** Create `src/app/pricing/page.tsx`, `src/lib/pricing-copy.ts`, `src/lib/pricing-copy.test.ts`.

**Interfaces, produces:** `export function pricingVisible(verified: boolean, viewer: Viewer | null): boolean` (verified, or a super admin); `export const PRICING_FAQ: { q: string; a: string }[]`.

- [ ] Failing tests: not verified and no viewer is false; not verified and a member is false; not verified and a super admin is true; verified and no viewer is true. No FAQ text contains an em dash or en dash.
- [ ] Page: `notFound()` when `pricingVisible` is false (`getViewerOrNull()`). Three plans from `PLANS_FOR_SALE` side by side with `formatBytes` and the monthly price; a yearly price only when set. Below: every plan includes the whole app, up to 8 people, and one person pays for the family. FAQ answers: who pays (anyone in the family, once for the family), storage full (uploads stop, everything stays), stopping payment (read-only, nothing deleted without long notice). No button or link to any payment. A super admin sees the placeholder notice on top. Load the `impeccable` skill before designing it; warm light theme, no dark mode.
- [ ] Tests, typegen, type-check. Commit `feat: pricing page, hidden until the numbers are verified`.

### Task 11: Storage audit script

**Files:** Create `scripts/storage-audit.mjs`, `scripts/storage-audit.test.mjs`; modify `package.json` (`storage:audit`).

- [ ] `export function findOrphans(objects: { key: string; size: number }[], knownKeys: Set<string>): { count: number; bytes: number; sample: string[] }` with tests. The script pages through the bucket listing, loads the three key columns of every photo, prints object count, total size, orphan count and size, and the first 20 orphan keys. It has no delete code. Commit `feat: storage audit report`.

### Task 12: Documents and the full gate

- [ ] `CLAUDE.md`: add facts for home family, photo sizes, plans, the storage limit, `/admin`, `/pricing` and the three scripts. `docs/free-vs-premium.md`: numbers point at `src/lib/plans.ts`; the photo cap row reads storage. `docs/ios-roadmap.md`: Phase C item 1 no longer proposes a new `families` table (the family is the customer, home family per vacation), item 3 marks what is done. Grep each document for the old claim.
- [ ] `pnpm verify` through the lock; read its exit line. Fix what fails.
- [ ] Draft pull request with the `pr-description` skill. Do not merge: merging deploys production, and Patrick decides when.
