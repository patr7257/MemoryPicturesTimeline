# Passport, XP and ranks

Status: approved by Patrick 2026-12-24. Look: mockup A (the leather booklet) with the rank bar and the tabs Passport, Ranks and Family of mockup C.
Paths are relative to the repo root.

## Intent

Each person gets a passport to leaf through, with a dated stamp for every country visit.
Travelling and keeping memories earns XP. XP gives one of 10 ranks, and a family can compare.
It must reward history already in the app, and never reveal a vacation the viewer cannot open.

## Decided by the owner

- A page "My Passport" with the stamps from all vacations, in order, each with a date.
- A custom stamp for each country, in a passport that reads like a real one.
- XP for countries, parts of the world, notifications and more. The rest is ours to invent.
- 10 ranks, a full XP counter per person, and a rating of everyone in the family.

## Proposed here

### Stamps

- One stamp per vacation and country, for each person tagged on the vacation. It shows the start date.
- A country gets stamps only while its `person_countries` row is `visited`. The passport then always agrees with `/countries`. Dismissed and wishlist rows give no stamp.
- A visited country with no vacation behind it gets one stamp with its year. Without a year it is undated and comes last.
- If a year set by hand (`updated_by` is not null) is earlier than the first vacation there, it gets its own year stamp. Automatic years are ignored here, because they can be stale after a date change.
- Order: date, then first photo time in that country, then country key. A year-only stamp comes before the dated stamps of that year.
- A vacation that has not started gives no stamp and no XP. If future vacations are the only source of a country, it waits too. "Today" is the Copenhagen day, as in `src/lib/push/on-this-day.ts`.

### XP

| Travel (everyone, also without a login) | XP |
|---|---|
| New country, seen in a vacation | 100 |
| New country, marked by hand only | 50, first 50 such countries |
| New continent / new region (25 regions, such as Northern Europe) | 300 / 50 |
| Vacation with at least one photo | 50, at most 12 per calendar year |
| Back in a country in a later year | 25, at most 4 per country |
| Vacation with three or more people tagged | 10 |
| Each travel decade after the first | 100 |
| 5, 10, 25, 50, 100 countries seen in vacations | 100, 200, 500, 1000, 2500 |

| Keeping memories (needs a login) | XP |
|---|---|
| Photo uploaded to a vacation | 2, at most 50 photos per vacation |
| Note or caption | 5, at most 10 per vacation |
| Complete vacation: chosen cover, end date, place, description (to its creator) | 40 |
| Notifications on / a passkey | 100 each, while it exists |
| Invited relative who has signed in | 100, at most 5 |

- A caption stores no author, so it counts for the photo's uploader.
- Private country notes never count. A total must not hint that one exists.

| Using the app (needs a login, added on Patrick's request 2026-12-24) | XP |
|---|---|
| Open a notification from the app | 10, at most 2 per day |
| Open the app on a new day | 2, once per day |
| See an "on this day" memory | 5, once per day |
| Look through a vacation someone else added, for the first time | 5 per vacation |
| Watch a slideshow to its end, on the phone or on the TV | 15, once per week |
| Active in 4 weeks in a row | 40, once per 4 weeks |
| First time discoveries: globe flight, map, slideshow, cast to TV, share map, share a vacation, turn a postcard, finish "How it works" | 25 each, once |
| Monthly challenge (for example: add a note to 3 old photos, place 5 photos on the map, finish a vacation) | 50 each, 3 per month |

- The repeating rows together give at most 50 XP per week, so travelling stays the main road: about 2,600 XP in a very active year. First views, discoveries and challenges are outside that cap because they run out or are few.
- Notes on other people's photos already count under Keeping memories.
- These cannot be derived from existing data. They need one small table, `xp_events` (user, kind, key, day in Copenhagen, unique on user, kind and key), so a repeat never counts twice. **This is a migration, which Patrick runs himself.** Everything else stays derived.
- The server decides the XP value and the caps on read. The client only reports that something happened, and the server checks what it can (the vacation is visible to the viewer, the kind is known).
- A notification open is reported by the page it opens: the push address carries a marker (`src/lib/push/payload.ts`, `public/sw.js`), which is dropped from the address after it is counted. Native iPhone notifications use the same marker later.
- Nothing is counted in the example family, and nothing before the table exists: activity starts at zero on release day.

### Ranks

Daydreamer 0, Day Tripper 250, Weekender 750, Backpacker 1500, Wanderer 3000, Voyager 5000, Pathfinder 8000, Navigator 12000, World Traveller 18000, Living Legend 25000.
None collides with a plan name in `src/lib/plans.ts`. Nothing here is behind payment.

### Balance check (worked by hand, assumptions stated)

- **Large history**: 23 countries from vacations, 4 continents, 9 regions, 69 vacations, 20 returns, 50 group trips, 3 decades. Travel gives 8,900.
  979 photos, 200 notes, 30 complete vacations, both one-offs and 3 relatives give 4,658. Total 13,558: Navigator, rank 8 of 10.
- **Same travel without a login**: 8,900, Pathfinder, rank 7. Travel alone carries a child or grandparent.
- **New user**, one vacation abroad with 5 photos: 510, Day Tripper at once. Completing it and turning on both one-offs gives 750, Weekender.
- **Farming**: marking every country by hand gives at most 2,500 + 2,100 + 1,250 = 5,850. That stops at Voyager.

### Where the starting position needs correcting

- "Deleting undoes it" is only partly true. Auto-visited only inserts (`src/lib/auto-visited.ts`), and nothing removes the country row with its vacation. The country then becomes a year stamp worth 50.
- Notification XP can vanish by itself. `src/lib/push/send.ts` deletes subscriptions that answer 404 or 410. The page must say "while on".
- The iPhone shell does not register the push worker (`CLAUDE.md`), so that XP is earned in a browser or home-screen app.
- Only admins can invite, so the invite XP is capped low to keep the ranking fair.

## Approaches

1. **Derive on read, with a memory cache for point lookups (picked), plus one small event table for using the app.** History counts at once, rules can be tuned freely. The only migration is that table. Rank can fall when data is deleted.
2. **A stored `trip_countries` table.** Faster on a cold start. Needs a migration, a backfill, and a sync on every photo, location and move change. It can drift.
3. **An XP ledger.** Gives a dated XP history and ranks that never fall. Needs backfill, undo rules and duplicate protection. Every rule change becomes a data migration.

**Cost, measured on the development PC with the real shapes:** loading takes about 110 ms once per process. 1,000 different points take 100 to 150 ms.
That is fine once, but wasteful per request. A rounded point always gives the same country, so a bounded in-process map needs no invalidation.
Points are already rounded to two decimals (`distinctPoints`), so real counts are lower. The VPS was not measured. Revisit approach 2 if a cold ranking takes over a second there.

## Data and code

### Reused

- `src/lib/auto-visited.ts`: `vacationPoints` and `distinctPoints`, so stamps and the map use the same evidence.
- `src/lib/active-family-queries.ts`: `getFamilyScope(viewer).people` is the ranking list.
- `src/lib/access.ts` `visibleTripIds`, `src/lib/access-policy.ts` `canSeeCountries`, `src/lib/country-queries.ts` `getPersonTarget`.
- `src/lib/scrapbook.ts` `hashCode`, `src/lib/person-colors.ts`, `src/lib/antimeridian.ts` `unwrapPolygon`.

### New

- `src/lib/passport/types.ts`: the contract. `PassportFacts`, `Stamp`, `XpLine`, `PassportView`, `RankingRow`. Plain JSON values only.
- `src/lib/passport/stamps.ts`: facts to ordered stamps, plus `redactStamps`. Pure.
- `src/lib/passport/xp.ts`: one table of values and caps, and facts to XP lines. Pure.
- `src/lib/passport/ranks.ts`: ranks, current rank, XP to the next. Pure.
- `src/lib/passport/stamp-catalog.json` and `.ts`: one entry per key in `src/lib/country-catalog.json` (239 today). Fields: `key`, `code2`, `code3`, `region`, `ink`, `frame`, `motif`.
  - `ink` and `frame` are neutral indexes that each mockup maps to its own colours and borders. `motif` is null until someone draws one.
  - Northern Cyprus and Somaliland have no dataset entry, so their codes are null and the stamp uses the name.
- `src/lib/passport/stamp-shapes.json`: key to SVG path. Imported only by a `server-only` module.
- `scripts/gen-stamp-catalog.mjs`: writes both JSON files from `world-atlas` and `world-countries`. Run with `node --import tsx`, because it uses `antimeridian.ts`. It keeps existing `motif` values.
- `src/lib/passport/queries.ts`: loads facts for a list of people in one read per table, and builds the views.
- `src/app/(app)/passport/page.tsx` and `src/components/passport/*`: the page, book, ranking and XP list.

### Changed

- `src/lib/country-lookup.ts`: a cached variant of `countryKeyAt`. A failed load is never cached.
- `src/actions/countries.ts`: `afterWrite` also revalidates `/passport`.
- `src/lib/nav.ts`: the passport tab and its root. `CLAUDE.md`: a Passport entry.

### Silhouettes

A rough estimate on a 100-unit grid gave 239 KB for all countries and 8.7 KB for the largest (Canada).
The server therefore sends only the paths in the opened passport, about 1 KB each on average. Tuvalu has no shape and gets a generic island.

### Variants and new stamps

- The variant comes from a hash of vacation id and country key, so it never changes when an older vacation is added.
- "New stamp" and "new rank" animations compare with what this device last saw, kept in `localStorage` like `src/lib/passkey-memory.ts`. The first visit sets the baseline silently. No migration.

## Privacy and access rules

- A viewer opens the passport of anyone they pass `canSeeCountries` for. This already covers self-run families and super admins. An id they may not see behaves as absent.
- `/passport` is the viewer's own. `/passport?person=<id>` is someone else's.
- Your own passport is never redacted: being tagged already lets you see the vacation.
- **Hidden vacations**: a stamp from a vacation the viewer cannot see is dropped. If the country then has no stamp left, it gets the year stamp from its visited row.
  The viewer learns only what `/countries` shows. No title, place, exact date, vacation id or count of returns leaves the server.
- "Visit number 2" is counted after redaction, or it would reveal hidden visits.
- `queries.ts` must read all vacations of a person to give everyone the same total. This is an exception to "never query trips unfiltered". The raw facts stay inside that file, and only redacted views are exported.
- The ranking shows name, rank, total XP and country count for the active family. Without a family it shows only the viewer.
- XP lines are shown to the person themselves. For a person without a login, super admins who can see them also get the lines.
- A login without a person has no passport and gets the same explanation as on `/countries`.

## Links, empty state, push and the iPhone app

- A stamp opens `/trips/[id]` when the vacation is visible, otherwise `/countries?person=<id>`. A ranking row opens that passport.
- An empty passport shows the first page, rank Daydreamer, and two ways to start: add a vacation, or mark a country.
- Push is not in the first version. Later, `new_rank` is one entry in `src/lib/push/registry.ts`, text in `copy.ts`, and a check after `syncVisitedForTrip`.
  `push_dispatch_log` can hold a key like `rank:<person>:<n>`, so no migration is needed. Current ranks must be seeded first, or everyone gets a push on release day.
- The bundled app can get the same `PassportView` from a route handler. The example account can run the same pure functions on made-up facts.

## Tests

- **Stamps**: order, several countries in one vacation, year only, undated, hand-set earlier year, dismissed, wishlist, future vacation, no GPS.
- **Redaction**: the serialized view of a hidden vacation contains no title, place, id or exact date.
- **XP**: every rule and cap, the profiles above as fixtures, and "every country by hand stays below Pathfinder".
- **Ranks**: 10 ranks, rising thresholds, exact boundaries, no name shared with `PLANS` or `PERSON_PLANS`.
- **Catalog**: same keys as the country catalog, a shape for every `hasShape` entry, a region for all, the output stable when regenerated.
- **Lookup cache**: same answers as `countryKeyAt`, one lookup per rounded point, failures retried.
- Dates are asserted on UTC parts or plain date strings. The gate is `pnpm verify` and `pnpm test:scripts`.

## Work split

| Task | Owns | Needs |
|---|---|---|
| 0. Contract | `src/lib/passport/types.ts` | Nothing. Merged first, then frozen |
| 1. Rules | `stamps.ts`, `xp.ts`, `ranks.ts` in `src/lib/passport/`, with tests | 0 |
| 2. Catalog | `scripts/gen-stamp-catalog.mjs`, `stamp-catalog.*`, `stamp-shapes.*`, with tests | 0 |
| 3. Server | `src/lib/passport/queries.ts`, `src/lib/country-lookup.ts`, `src/actions/countries.ts`, with tests | 0, then 1 and 2 |
| 4. Page | `src/app/(app)/passport/`, `src/components/passport/` | 0 and a chosen mockup, on fixtures until 3 lands |
| 5. Wiring | `src/lib/nav.ts`, `src/lib/nav.test.ts`, `CLAUDE.md` | Last. Same builder as the menu rework |

After task 4, run `pnpm build` once so the typed routes know `/passport`.

## Defaults chosen on the recommendation (easy to change, no data depends on them)

Option A of each is what gets built.

1. **Does the home country get stamps?** A photo taken at home before departure gives Denmark a stamp on that vacation. The app does not know anyone's home country.
   - A: treat it like any other country. No migration. **Recommended for the first version.**
   - B: store a home country per person and give it no stamps. Truer to a passport, but needs a migration.
2. **What is a country marked by hand worth?**
   - A: 50 XP, first 50 countries. **Recommended**: old trips count, but tapping the map cannot win.
   - B: 100 XP like the others. Kinder to grandparents, easy to farm.
3. **May the family total include vacations some relatives cannot see?**
   - A: yes, as a number only. **Recommended**: everyone sees the same ranking.
   - B: no. Nothing can be guessed from a total, but each viewer sees a different ranking.
