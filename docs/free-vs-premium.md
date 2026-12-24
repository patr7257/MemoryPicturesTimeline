# Free vs Premium

What is free and what the two kinds of subscription add. The tiers, sizes and
prices are in `src/lib/plans.ts`, the words in `src/lib/pricing-copy.ts`, the
page is `/subscriptions`. Only the storage limit is enforced in code yet:
the free vacation and photo counts and the personal extras are not.

## The model

- **Family subscription**: room for photos, paid once for the whole family.
  Free is counted in vacations and photos, the paid tiers in storage.
- **Personal subscription**: extra features for one person, in every family
  they are in. The rows marked Premium below are the extras; which tier
  holds which is in `PERSON_PLAN_COPY`.
- **Existing families** stay on the founder plan for good: the storage of Max,
  and every extra for the people in them, for as long as they are in one.
- **Lapsed**: extras switch off and a family above the free size goes
  read-only. Nothing is deleted without long notice.
- **Not a backup**: said on `/subscriptions`; sign-up and the terms must say
  it too.

## The list

Status: **built** (in the app today), **planned** (designed, not built),
**parked** (idea only).

| Area | Feature | Status | Free | Premium |
|---|---|---|---|---|
| Core | Timeline, vacations, scrapbook vacation pages | built | yes | yes |
| Core | Photo upload with date and GPS | built | up to the plan's storage | up to the plan's storage |
| Core | Captions, set date and location by hand | built | yes | yes |
| Core | Notes on vacations and photos | built | yes | yes |
| Family | Members, invites, passkey sign-in | built | yes | yes |
| Family | People tagging, family and person filter | built | yes | yes |
| Family | Several families in one space, each private to its members | built | yes | yes |
| Family | Share a vacation with people who were not on it | built | yes | yes |
| Maps | Photo map (every GPS photo at its spot) | built | yes | yes |
| Maps | Globe with vacation pins | built | yes | yes |
| Slideshow | Plain fade slideshow | built | yes | yes |
| Slideshow | 3D projector slideshow | built | no | yes |
| Push | New photos, new vacation | built | yes | yes |
| Push | On this day | built | no | yes |
| Countries | Mark countries and territories | built | no | yes |
| Countries | Stats: count, UN members, percent of world, per continent | built | no | yes |
| Countries | Countries filled in from your vacations | built | no | yes |
| Countries | Share map as image | built | no | yes |
| Countries | 3D globe view | built | no | yes |
| Countries | Several people on one map, a colour per person | built | no | yes |
| Countries | Wishlist ("want to go") | built | no | unlimited |
| Countries | Year and private note per country | built | no | yes |
| Countries | Regions, states, cities | parked | no | yes |
| Photos | Bulk location for selected photos | parked | yes | yes |
| Photos | Place search in the location picker | parked | yes | yes |
| Photos | HEIC originals | parked | yes | yes |
| Photos | Video | parked | no | yes |
| App | Installable on the home screen | built | yes | yes |
| App | Native iPhone app, native photo picker, share sheet | planned | yes | yes |

Countries became a personal extra as a whole on 2026-12-23. The split can change freely until the day something
is charged for; nothing here is enforced in code yet.

## Open decisions

| Question | Notes |
|---|---|
| Plan sizes, prices, trial | Proposals in `src/lib/plans.ts`; tracked in the pricing issue |
| Personal extras in the iPhone app | Apple's exception for companion apps covers cloud storage, not extra features sold on the web: see the design in `docs/superpowers/specs/2026-12-23-free-app-and-subscriptions-design.md` |
