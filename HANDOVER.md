# HANDOVER.md

## Scope

Launching Vacation Timeline (formerly Memories) as an iPhone app, free first:
`docs/superpowers/specs/2026-12-23-free-app-and-subscriptions-design.md` replaces
the company-first order below. Then: Patrick's company with a CVR number,
the business setup at Apple, and the product changes a public paid app needs.
Long view with status markers: `docs/ios-roadmap.md` (Phases B, C and D).
Facts a session needs: `CLAUDE.md`.

## TLDR of session outcome

- **Done**: signing in inside the iPhone app. The passkey and the sign-in mail
  both work on Patrick's iPhone.
- **Done**: text fields no longer make an iPhone zoom in (every field is 16px
  on touch screens).
- **Done, not proven on a real TV**: casting to Chromecast and Google TV from
  the iPhone app and from Chrome. The button shows for super admins only.
- **Done, not yet seen against Apple**: the TestFlight tester step adds a
  tester Apple refuses to assign, and never fails an uploaded build.
- **Not started**: the company, the paid-app setup at Apple, and everything in
  Phase C that is not marked built.
- **Not started**: notifications in the iPhone app (native push).

## Prioritized next steps

1. Company first, with Patrick, one step at a time: read the live rules on
   `https://virk.dk` and `https://skat.dk`, settle the open questions in
   Phase B and the accountant list in the roadmap, then register the
   enkeltmandsvirksomhed with MitID. Only Patrick can submit it. Settle early:
   company name, address (it becomes public), industry code, start date, moms.
2. Business bank account or a separate account, as Apple's payout form needs.
3. App Store Connect, Business: Paid Apps Agreement, bank, tax forms, Small
   Business Program, trader status under the Digital Services Act (address,
   phone and email become public; verification can take weeks, so start it
   the day the CVR exists). EndoMonday shares the account and is declared
   non-trader: decide what the change means for it.
4. Settle the plan numbers (GitHub issue 18) and the decisions below, then flip
   `PLANS_VERIFIED`.
5. Brainstorm and write the design for the paid app, in rounds. Suggested
   order: open sign-up and family ownership, bundled interface with bearer
   sign-in (with signed image URLs), account and family deletion with data
   export, subscriptions through RevenueCat, native push and native photo
   picker, then the store listing and review notes.
6. Test casting on a real TV with the four tests in
   `docs/superpowers/specs/2026-12-22-chromecast-design.md`. For that, register
   the device in the Cast console (its Cast serial number, 15 minutes wait, a
   restart). Then publish the receiver and set `CAST_OPEN_TO_EVERYONE` to true.
7. Native notifications: APNs with EndoMonday `apps/server/src/apns/` as the
   reference, Web Push kept for browsers. `push_subscriptions` needs a platform
   and token shape; the prune logic in `src/lib/push/send.ts` is the seam.
   Brainstorm first.
8. Before April 2027: Apple then accepts only builds made with Xcode 27 and the
   iOS 27 SDK (its mail ITMS-90725). `.github/workflows/ios.yml` picks the
   newest Xcode 26 and checks for the iOS 26 SDK: change both, and check that
   the runner image has Xcode 27. EndoMonday's workflow uses the same pattern.
9. Smaller leftovers: harden `src/components/auth/AppLinkListener.tsx` (a
   module-level in-flight set, read the handled list again just before
   recording); a test for the `updateTrip` home family wiring; keyboard focus
   is lost after the Cast "No TV found" dialog closes; the TV page has no
   handwriting font of its own; at 1280 px a super admin's avatar overlaps
   "Admin" in the top bar.

## Verbatim resume commands

Start an iPhone build from main (signs and uploads to TestFlight):

```powershell
cd "C:\Users\pr\repos\1-Personal\MemoryPicturesTimeline"; $env:GH_CONFIG_DIR = "C:\Users\pr\.config\gh-personal"; gh workflow run ios.yml -R patr7257/MemoryPicturesTimeline --ref main; Remove-Item Env:\GH_CONFIG_DIR
```

```powershell
cd "C:\Users\pr\repos\1-Personal\MemoryPicturesTimeline"; pnpm dev
```

```powershell
cd "C:\Users\pr\repos\1-Personal\MemoryPicturesTimeline"; pnpm verify
```

```powershell
cd "C:\Users\pr\repos\1-Personal\MemoryPicturesTimeline"; pnpm storage:audit
```

## Gotchas discovered

- GitHub often has no arm64 Mac free: the job waits 15 minutes and fails
  without a single step. The repository variable `IOS_RUNNER` is therefore
  `macos-15-intel`.
- iOS gives no way to tell "local network permission refused" from "no TV
  here", so the app's Cast button always shows for whoever may cast.
- A Cast receiver that is not published is found only by devices registered in
  the Cast console.
- The sign-in screen says "on its way" for any address. When no mail comes,
  look for `magic-link request for non-family email dropped` in the service log.
- An iPhone app build and the site are deployed separately: the app loads the
  live site, so a change to the Cast contract must keep older app builds
  working.
- Claude Code's auto mode refuses writes to the production database
  (`pnpm db:migrate`, any script with an apply flag). Hand Patrick the line;
  read-only queries and dry runs are allowed.
- A family created on `/family` starts on the Free plan. Set it to Founder
  on `/admin` until plans are sold.
- `src/app/og-image.test.ts` imports the root layout and stubs every
  component it mounts. A new component in `src/app/layout.tsx` needs a stub.
- Vitest does not resolve the `@/` alias: use relative imports in files that
  are unit tested directly.
- A client component must not import `src/lib/plans.ts` (it carries the
  prices). The people cap lives in `src/lib/family-cap.ts`.
- The iPhone workflow builds on every push to a pull request that carries
  the label `ios-build` (macOS minutes). Remove the label when not building.
- The signing repo is shared with EndoMonday, which is live in the App
  Store. This repo's deploy key there is read-only. A new capability (push,
  in-app purchase) changes the profile: that needs a temporary write key plus
  the repository variable `MATCH_READONLY=false` for one run, both removed
  afterwards.
- iOS reads the site association file from Apple's CDN when the app is
  installed. Check
  `https://app-site-association.cdn-apple.com/a/v1/memories.patrickrobel.dk`
  after changing it, then install a fresh build.
- The App Store Connect version record is 1.0; the build's marketing version
  comes from `mobile/package.json` (1.0.0). They must match before a build
  can be attached to the store version: unverified whether 1.0.0 matches 1.0.
- A refused upload (family full) keeps the uploaded original in storage on
  purpose; `pnpm storage:audit` lists such leftovers.
- `scripts\push-dokploy-env.ps1` replaces the whole production env and signs
  everyone out; `pnpm dev` rewrites `next-env.d.ts` (never commit it).

## Open decisions waiting on Patrick

- Company name, and home address or another address as the public one?
- Company form: enkeltmandsvirksomhed (the roadmap's choice) or ApS?
- Do paid plans unlock features as well as storage, yes or no?
- Plan sizes and prices: keep the placeholders (2 GB free, 50 GB at 19 kr,
  500 GB at 59 kr) or change them? Yearly price and trial?
- What do the current families get when sales open: founder plan for good?
- Brand and domain for strangers: keep `memories.patrickrobel.dk` or a new
  domain? A new one changes passkeys, so decide before open sign-up.
- Minimum iOS version 17.0, fine or lower?
- Delete the leftover branch `chore/copy-apple-secrets-once` in the
  EndoMonday repo, yes or no?
- A script for importing from an archive folder, bulk location setting, place
  search in the location picker: build each, yes or no?

## Environment state

- No dev server and no Docker container of this project is needed or running.
- One Dokploy schedule on the memories app ("on-this-day push").
- A Google Cast developer account exists on Patrick's personal Google account,
  with the receiver FamilyMemories, unpublished and without test devices.
