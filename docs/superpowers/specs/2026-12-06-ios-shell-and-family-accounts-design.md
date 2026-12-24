# iOS shell and family accounts: design for round one

Round one of turning Memories into a paid iPhone app. Two tracks that do not
block each other, plus the business track that needs no code.

Later rounds, each with its own design: open sign-up, bundled interface with
bearer sign-in, in-app purchase, native push, account deletion. The long view
stays in `docs/ios-roadmap.md`.

## Intent

Patrick wants Memories sold to other families as an iPhone app. A family pays
for storage. Before strangers can sign up, three things must be true: the app
exists on an iPhone through Apple's pipeline, the system knows how much each
family stores, and Patrick can see that from one page. A pricing page says
what the plans are.

## Decided by Patrick (2026-12-06)

- The family is the customer. No layer above it. The existing `families`
  table is the account.
- Anyone in a family may be the one who pays; someone has to. A person in two
  families is never charged twice for one family.
- The price is per family, not per person. (Since 2026-12-24 each plan has its own
  number of people and vacations, `src/lib/plans.ts`.)
- Every vacation has one home family. All its photos use that family's
  storage, whoever uploads them.
- Plans are built with placeholder numbers (below), not verified. Issue #18
  tracks settling them. Nothing with these numbers goes public before that.
- Build order: approach A (below).
- First TestFlight builds go to Patrick only, internal group.
- Signing reuses the fastlane match repo `patr7257/endomonday-signing`.
- Earlier, in `docs/ios-roadmap.md`: Capacitor shell, bundle id
  `dk.patrickrobel.memories`, passkeys and magic link only, in-app purchase
  through RevenueCat later, seller is an enkeltmandsvirksomhed on the
  existing Individual Apple account.

## Goals

1. A signed build of "Memories" on Patrick's iPhone through TestFlight, built
   on GitHub Actions, loading the live site, with sign-in working inside it.
2. Every vacation has a home family and every photo has a stored size, so
   storage per family is one SQL sum.
3. Plans exist in code as one tested config, and a family's plan limits its
   uploads.
4. `/admin`: a desktop page for super admins showing usage and storage for
   every family.
5. `/pricing`: the plans page, hidden from the public until the numbers are
   verified.

## Non-goals in this round

- Open sign-up. Families are still created by super admins on `/family`.
- Taking money. No in-app purchase, no RevenueCat, no payer field.
- Gating the depth features of `docs/free-vs-premium.md` (3D projector and
  so on). Only storage is limited here.
- Bundled interface, bearer sign-in, native push, native photo picker.
- Moving R2 objects under a family prefix. Keys stay as they are; the home
  family lives in the database.
- Changing who can see a vacation.

## Anti-goals

- A member seeing another family's numbers, or any total across families.
- A plan limit that bites the families using the app today.
- Placeholder prices reaching anyone but a super admin.
- A match run from this repo disturbing EndoMonday's signing.
- The `three`, MapLibre or admin code landing in a first-load bundle it is
  not in today.

## Approaches

| | Order | Trade-off |
|---|---|---|
| A (picked) | Track 1: TestFlight shell on the live site. Track 2 beside it: home family, photo sizes, plans, admin page, pricing page | The Apple pipeline and storage accounting are proven early and independently. The live-site shell cannot pass App Review, so part of it is replaced later |
| B | Bundled interface and bearer sign-in before the first TestFlight build | Nothing thrown away, but weeks of refactor before anything is on a phone, and the image proxy with bearer auth is unsolved |
| C | All web business work first, iOS last | No early Apple dependency, but the iOS unknowns surface last |

Patrick picked A: the admin and pricing pages land in the first round, and
track 1 mostly waits on Apple and CI while track 2 is plain repo work.

## Track 2: family accounts

### Data model

One Drizzle migration.

- `families.plan`: text, not null, default `'free'`. One of the plan ids
  in `src/lib/plans.ts`. The migration sets every existing family to
  `'founder'`.
- `trips.family_id`: uuid, references `families.id`, on delete restrict,
  nullable. Null means "not placed yet" and exists only for vacations created
  before this change.
- `photos.bytes`: bigint (Drizzle `mode: "number"`), nullable. The sum of
  the original and both resized copies. Null means "not measured yet".

Builder's call, marked: `trips.family_id` stays nullable in this round. A
later migration makes it not null once the admin page shows zero unplaced
vacations.

### Home family rules

Pure decisions in `src/lib/access-policy.ts` or a new
`src/lib/home-family.ts`, unit tested.

- `createTrip` requires a family id. A member may pick a family they
  belong to; a super admin any family. The new-vacation form already asks for
  the family before "Who was here": that choice becomes the home family.
- Changing the home family later: whoever may manage the vacation
  (`canManageTrip`), to a family they belong to; a super admin to any.
- The home family decides storage only. Visibility is unchanged: tagged
  people, shared people, the creator and super admins. People from other
  families can still be tagged, shared in and upload.
- `deleteFamily` refuses while the family is home to any vacation.
- A family holds as many people as its plan (`maxPeople` in
  `src/lib/plans.ts`). `setFamilyPeople`, `setPersonFamilies` and
  `addPerson` refuse an addition that would exceed it. A family already
  above that keeps its people and can only shrink.

### Placing existing vacations

`scripts/backfill-home-family.mjs` (`pnpm backfill:home-family`, dry run
unless `BACKFILL_HOME_FAMILY_APPLY=1`, same shape as
`scripts/backfill-visited.mjs`). Planner is pure and tested: a vacation
whose tagged people all share exactly one family goes there; every other
vacation is reported and left null. Patrick places the rest on `/admin`.

### Photo sizes

- Finalize stores `bytes` as original length plus both resized lengths. It
  already holds all three buffers.
- `scripts/backfill-photo-bytes.mjs` (`pnpm backfill:photo-bytes`, dry
  run unless `BACKFILL_PHOTO_BYTES_APPLY=1`): a HEAD request for each of
  the three keys of every photo with null `bytes`. A missing object is
  reported, not guessed.
- Check `deleteTrip`: the roadmap says it leaves the stored files behind.
  If so, it deletes them after the commit, best effort, the way
  `deletePerson` does.

### Usage

`src/lib/usage-queries.ts`: storage of a family is
`sum(photos.bytes)` over photos whose vacation has that home family.
Computed on read. No counter table: the numbers are small and a counter can
drift.

Unsorted photos (no vacation) belong to no family. They are counted per
uploader and shown on `/admin` as their own line. Deferred, marked: when a
limit can bite a real customer, "Sort later" must pick a family first.

### Plans

`src/lib/plans.ts`, pure and tested. The single place for every number.

| Id | Name | Storage | Month | Year |
|---|---|---|---|---|
| `free` | Free | 2 GB | 0 kr | |
| `plus` | Plus | 20 GB | 19 kr | not set |
| `max` | Max | 80 GB | 59 kr | not set |
| `founder` | Founder | same as Max | not for sale | |

`PLANS_VERIFIED = false` sits beside them. While false, `/pricing`
exists only for super admins and `/admin` shows a notice linking issue #18.

### Enforcing the limit

- Presign takes the upload target (vacation id or sort later) next to
  content type and size. For a vacation it resolves the home family, and
  refuses with a clear message when used plus declared size exceeds the
  plan's storage. The presigned PUT is signed with the declared content
  length, so the declared size is binding.
- Finalize refuses when the family is over its limit with the true size.
  It leaves the refused original in storage (changed after review: a retry
  racing a request that is still storing the same photo could otherwise
  erase a stored photo's original). `pnpm storage:audit` lists leftovers.
- An unplaced vacation and a sort-later upload are not limited in this
  round.
- A full family stays fully readable. Nothing is deleted.

### `/admin`

Route `src/app/(app)/admin/page.tsx`, server component. Anyone but a super
admin gets `notFound()`. A nav entry "Admin" shows for super admins on
desktop only. Built for a wide screen; on a phone it is readable, not
optimised.

Reads live in `src/lib/admin-queries.ts` (each starts from the viewer and
returns nothing to a non-admin); shaping is pure in
`src/lib/admin-stats.ts`, tested. Writes are server actions in
`src/actions/admin.ts` returning `{ ok, error }`.

```
Admin                                         [placeholder prices: issue #18]

Totals   4 families   17 people   9 logins   212 vacations   8,431 photos
         41.2 GB stored   about 4 kr a month in R2

Families
Name      Plan       People  Logins  Vacations  Photos  Storage            Last upload
Robel     [Founder]  6 / 8   4       140        6,020   29.8 GB of 80 GB   2 days ago
Hansen    [Free   ]  5 / 8   3       60         2,100   1.9 GB of 2 GB #   3 weeks ago

Needs attention
- 12 vacations without a home family            [pick a family for each]
- 340 photos without a measured size            (run pnpm backfill:photo-bytes)
- 58 unsorted photos, 0.4 GB, by uploader
- 3 invited people who never signed in

Activity, last 12 weeks
Week      Photos added   Vacations created   Notes   People who signed in
```

(The names and numbers in the sketch are made up.)

- Totals: families, people, logins, vacations, photos, stored bytes, and an
  estimated R2 cost from one rate constant in `plans.ts`.
- Families: one row each. The plan is a select a super admin can change;
  until payments exist this is how a plan is set.
- Needs attention: unplaced vacations with a family picker per row, photos
  without a size, unsorted photos per uploader, families above their limit
  or with more people than it holds, invited members who never signed in.
- Activity: per week for 12 weeks, photos added, vacations created, notes
  written, distinct people with a session. Plus the number of push
  subscriptions.
- Builder's call, marked: weeks and "last upload" are shown in Copenhagen
  time, like the rest of the app's day logic; stored timestamps stay as they
  are. Patrick can overrule this.
- `scripts/storage-audit.mjs` (`pnpm storage:audit`, report only): lists
  the bucket and compares it with the database, printing the count and size
  of objects no photo points at. It deletes nothing.

Members see their own family's storage on `/family` as one line with a bar
("1.9 GB of 2 GB"), from the same usage query, scoped by
`getViewerFamilies`. No other family's number.

### `/pricing`

Route `src/app/pricing/page.tsx`, outside the `(app)` group. While
`PLANS_VERIFIED` is false it is `notFound()` for everyone but a
signed-in super admin. Content, all from `plans.ts`: the three plans side
by side with storage and price, what every plan includes (the whole app,
one person pays for the family), and answers to: who pays, what
happens when storage is full, what happens to photos if a family stops
paying (read-only, nothing deleted without long notice). No buy button and
no link to any payment: purchases will happen in the iPhone app.

Look and exact numbers follow the `impeccable` and `frontend-ui-patterns`
skills at build time, inside the existing warm light theme.

## Track 1: iOS shell on TestFlight

Roadmap Phase A, with today's decisions filled in. EndoMonday paths are the
templates.

- `mobile/`: its own package and lockfile, not a pnpm workspace member, so
  the Docker build and the Dokploy watch paths stay untouched.
  `capacitor.config.json` with `appId dk.patrickrobel.memories`,
  `appName Memories`, `server.url https://memories.patrickrobel.dk`, and
  a small offline page as `webDir`. Capacitor 8; exact pins checked live
  when run.
- `scripts/ios-setup.mjs` with its test twin, from
  EndoMonday:`scripts/ios-setup.mjs`: registers the bundle id with
  Associated Domains, and the TestFlight group and tester.
- `.github/workflows/ios.yml` from EndoMonday: label `ios-build` on a
  pull request, pinned macOS runner with the `IOS_RUNNER` fallback,
  generates `mobile/ios` once on CI for committing, then signs and uploads.
- `mobile/fastlane/Fastfile`: lane `beta`, match in read-only mode
  against `patr7257/endomonday-signing`, app identifier
  `dk.patrickrobel.memories` only. One first run may write, to create the
  Memories profile; it must not force or touch the EndoMonday identifiers.
- Info.plist: `ITSAppUsesNonExemptEncryption` NO, camera and photo library
  usage texts.
- Icon: 1024 px, opaque, from `src/app/icon.svg`, by extending
  `scripts/gen-app-icons.mjs`.
- AASA: route handler for `/.well-known/apple-app-site-association` with
  `webcredentials` and `applinks` on `/app/link` only, Team ID from
  env. Pure builder function, tested.
- Sign-in in the shell: cookies work, the site is first party. Passkeys in
  the webview are tried first; if they fail on the device, the fallback is
  the native passkey plugin. Magic link: the mail link moves to
  `/app/link?token=`, a page that signs in on the web and shows "Open in
  the app" on a custom URL scheme.
- The push service worker is not registered inside the shell. No native push
  in this round; the home-screen web app keeps its alerts.
- Steps only Patrick can do, one at a time when reached: the App Store
  Connect API key values as GitHub secrets, the app record in the App Store
  Connect web UI, the Team ID.

## Business track (no code)

- CVR as an enkeltmandsvirksomhed on `virk.dk`: reported free and quick,
  from secondary sources only. Check the official page before filing.
- Before anything is charged: the accountant questions in
  `docs/ios-roadmap.md`, the Paid Apps Agreement, trader status (address,
  phone and email become public on the App Store page).
- Needed only before the payments round, not for this round.

## Documents changed with the code

`CLAUDE.md` (home family, sizes, plans, admin, pricing, the shell),
`docs/ios-roadmap.md` (the multi-tenancy section still describes a new
`families` table; the open decisions settled today),
`docs/free-vs-premium.md` (points at `plans.ts` for numbers).

## Left to the builder

- File and function names beyond those given.
- The exact refusal texts.
- How the admin table is laid out, within the sketch.
- Whether usage reads are one query or several.

## Settled after the builder review

Answered from the project:

- The shell stays internal, Patrick only, for the whole round. No work to
  make the live-site shell pass a review.
- The native passkey fallback keeps rpID `memories.patrickrobel.dk` and
  origin `https://memories.patrickrobel.dk`, the same as the web (proven in
  EndoMonday). No existing passkey is affected. Nothing in the passkey env
  changes.
- This repo gets its own deploy key on the signing repo.
- Apple secrets: Patrick has the APNs key (`APNS_KEY_ID`, `APNS_KEY_P8`)
  saved, which is the push key and is not needed in this round. The App
  Store Connect key (`ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8`),
  `APPLE_TEAM_ID` and `MATCH_PASSWORD` exist only as GitHub secrets of
  the EndoMonday repo. A one-off `workflow_dispatch` job there copies them
  into this repo's secrets without printing them, using a short-lived token
  from Patrick with secret write access to this repo only. The job and the
  token are removed afterwards. Patrick confirms at that step; the fallback
  is a new Team key made by hand.

Builder's calls, marked for Patrick to overrule:

- A photo without a measured size counts as zero. To keep that harmless, the
  plan select on `/admin` refuses to move a family off Founder while any
  photo in its vacations has no size.
- A member who belongs to no family cannot create a vacation and is told to
  ask an admin. Today such a member could. In the customer model everyone is
  in a family.
- The mail link to `/app/link?token=` sits beside the normal web flow: in
  a browser without the app it signs in exactly as today.
- Moving a family to a plan below what it already stores succeeds, with a
  warning in the select. The family is then full: uploads are refused,
  everything stays readable, nothing is deleted.

## Open, for later rounds

- Whether the depth features stay tied to the plan now that the price buys
  storage.
- Sort later against a family's limit.
- Who is recorded as the payer.
