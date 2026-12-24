# Free vs Premium

What is free and what the two kinds of subscription add. The tiers, sizes and
prices are in `src/lib/plans.ts`, the words in `src/lib/pricing-copy.ts`, the
page is `/subscriptions`. The limits of the family plans are enforced. The
personal extras are built and checked on the server, behind a switch that is off
(`PERSON_PLANS_ENFORCED`): until it is on, everyone has all of them.

## The model

- **Family subscription**: room, paid once for the whole family. Every plan has a
  number of family members and of vacations; Free also counts photos per
  vacation, the paid tiers storage.
- **Personal subscription**: extra features for one person, in every family
  they are in. The rows marked Premium below are the extras; which tier
  holds which is in `src/lib/features.ts`, in the words of `PERSON_PLAN_COPY`.
- **Existing families** stay on the founder plan for good: the limits of Max,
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
| Slideshow | Photo and vacation slideshows, plain fade, shuffled, photos only, 7 seconds each | built | yes | yes |
| Slideshow | By time, with dates and notes, at your own pace (also on the TV) | built | no | Globetrotter |
| Slideshow | 3D projector slideshow | built | no | Globetrotter |
| Push | New photos, new vacation | built | yes | yes |
| Push | On this day | built | no | Explorer |
| Countries | Mark countries and territories | built | no | Explorer |
| Countries | Stats: count, UN members, percent of world, per continent | built | no | Explorer |
| Countries | Countries filled in from your vacations | built | no | Explorer |
| Countries | Share map as image | built | no | Explorer |
| Countries | 3D globe view | built | no | Globetrotter |
| Countries | Several people on one map, a colour per person | built | no | Globetrotter |
| Countries | Wishlist ("want to go"), no limit | built | no | Explorer |
| Countries | Year and private note per country | built | no | Explorer |
| Countries | Regions, states, cities | parked | no | yes |
| Photos | Bulk location for selected photos | parked | yes | yes |
| Photos | Place search in the location picker | parked | yes | yes |
| Photos | HEIC originals | parked | yes | yes |
| Photos | Video | parked | no | yes |
| App | Installable on the home screen | built | yes | yes |
| App | Native iPhone app, native photo picker, share sheet | planned | yes | yes |

Countries became a personal extra as a whole on 2026-12-23. The split can change freely until the day something
is charged for. Without the plan a feature stays visible with a lock, the Countries
page shows an example, and what someone has stays stored.

## Open decisions

| Question | Notes |
|---|---|
| Plan sizes, prices, trial | Proposals in `src/lib/plans.ts`; tracked in the pricing issue |
| Personal extras in the iPhone app | Apple's exception for companion apps covers cloud storage, not extra features sold on the web: see the design in `docs/superpowers/specs/2026-12-23-free-app-and-subscriptions-design.md` |
