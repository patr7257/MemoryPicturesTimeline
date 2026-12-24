# HANDOVER.md

## Scope

Vacation Timeline as a free iPhone app in the App Store, with subscriptions sold
later with Stripe on the web. Plan:
`docs/superpowers/specs/2026-12-23-free-app-and-subscriptions-design.md`. Long view:
`docs/ios-roadmap.md` (its company-first and In-App Purchase order no longer
holds). Facts a session needs: `CLAUDE.md`.

## TLDR of session outcome

- **Done, live on the web**: the passport (stamps, XP, ten numbered ranks, family
  ranking), the Demo tour with a made-up family, "How it works", invitations by mail
  link, the flight from the globe, the notification bell and its page.
- **Done, live on the web**: My family as one page with figures, members and invite;
  sharing inside the family, with everyone in it by default; own name, initials and
  colour; the admin dashboard for storage, cost, database and use.
- **Done, live on the web**: plans with limits for people, vacations and storage, two
  subscription tabs, and locks with an upgrade popup for the personal plans. The locks
  are switched off (`PERSON_PLANS_ENFORCED` in `src/lib/plans.ts`): everything is open.
- **Not proven**: casting past ten minutes on the real TV (the fix is live), the flight's
  speed on a real iPhone, a real invitation mail, and the iPhone list below.
- **Waiting for a new iPhone build**: the name "Vacation Timeline" under the icon, the
  launch screen with the app's own mark, dark status bar text.
- **Not started**: notifications in the iPhone app, account and family deletion, the
  bundled app, the App Store listing. Payment is worked on in a session of its own; it
  plugs in at `src/lib/payments.ts`.

## Prioritized next steps

1. Check that the database updates have run: `xp_events`, `person_initials` and
   `notifications` exist. Until then the bell stays empty and own initials cannot be saved.
2. Test casting on the real TV: stop casting, cast again, run a slideshow for more than
   15 minutes with the phone locked, then switch input on the TV.
3. When Patrick says so, build the final TestFlight version from main and take the real
   iPhone list with Patrick, one step at a time.
4. Native notifications in the app (APNs). EndoMonday
   `apps/server/src/apns/` and `apps/web/src/lib/native-push.ts` are the reference;
   this app needs a device token table, `@capacitor/push-notifications`, the Push
   capability with a regenerated signing profile, and two APNs variables. It also
   helps with App Review guideline 4.2.
5. Delete my account and delete my family, inside the app (Apple guideline
   5.1.1(v)). Decided: the person chooses whether their photos stay, a family always
   has an admin, and when the last admin leaves everything in the family is deleted,
   photo files included. The subscriptions page already describes this. Add data
   export, privacy policy, terms and a support page.
6. HEIC uploads (refused with 415 now) before strangers can sign up.
7. The bundled app instead of loading the live site: static interface, bearer
   sign-in, signed image addresses, native photo picker. Then the listing, review
   notes and App Review.
8. Open sign-up with `SIGNUP_OPEN=1` when 5 and 6 are live, after a limit on how many
   invitations one admin can send.
9. Stripe in test mode, then live once there is a company with a non-home address.
10. Before April 2027: Apple then accepts only builds made with Xcode 27 and the iOS
    27 SDK (mail ITMS-90725). `.github/workflows/ios.yml` picks the newest Xcode 26.
11. Smaller: the ZeptoMail sender is still on the old domain; add `APPLE_TEAM_ID` to
    the key list of `scripts/push-dokploy-env.*` before anyone runs it; a signed-out
    notification tap loses its target page; no push health report script.

## Only a real iPhone can confirm

- Notch and home indicator in the photo viewer, slideshow, dialogs, and sideways.
- Toasts level with the app name, gone at the first tap.
- Save photo: the share sheet opens, also for a large photo ("Ready, tap to save").
- Pinch on a photo does not change photo or shrink the card; the postcard turns
  without showing a mirrored side.
- The keyboard does not cover the login, the caption editor or the picker sheets.
- The sign-in link in the mail opens the app; the code works in a home-screen app.
- One passkey signs in both in Safari and in the app.
- Cast: the TV is found, photos show, a slideshow runs on while the phone is locked.

## Verbatim resume commands

Start an iPhone build from main (signs and uploads to TestFlight):

```powershell
cd "C:\Users\pr\repos\1-Personal\MemoryPicturesTimeline"; $env:GH_CONFIG_DIR = "C:\Users\pr\.config\gh-personal"; gh workflow run ios.yml -R patr7257/MemoryPicturesTimeline --ref main; Remove-Item Env:\GH_CONFIG_DIR
```

```powershell
cd "C:\Users\pr\repos\1-Personal\MemoryPicturesTimeline"; pnpm db:migrate
```

```powershell
cd "C:\Users\pr\repos\1-Personal\MemoryPicturesTimeline"; pnpm verify
```

```powershell
cd "C:\Users\pr\repos\1-Personal\MemoryPicturesTimeline"; pnpm dev
```

```powershell
cd "C:\Users\pr\repos\1-Personal\MemoryPicturesTimeline"; pnpm storage:audit
```

## Gotchas discovered

- A home-screen install from the old address never becomes the new app: people
  delete the old icon, open `https://vacationtimeline.com`, and add it again. Their
  old notification subscriptions (rows in `push_subscriptions` created before
  2026-12-23 12:16 UTC) keep working and give double notifications that open a login
  page, until those rows are deleted. `pnpm cleanup:old-push`
  removes them, but only for people who also have a new one (dry run first; it deletes
  only with `CLEANUP_OLD_PUSH_APPLY=1`).
- An installed iPhone web app has its own cookies and mail links open in Safari: only
  the code from the mail, or a passkey, signs in there.
- Web Push does not exist inside the iPhone app.
- Safari on an iPhone cannot cast; the iPhone app and Chrome elsewhere can.
- iOS gives no way to tell "local network permission refused" from "no TV here".
- The Cast contract is used by the TV page (live) and by iPhone builds already
  installed: only add optional fields.
- Pull requests run no automatic check except the iPhone build, and that only with
  the label `ios-build`. `pnpm verify` locally is the gate.
- Claude Code's auto mode refuses writes to the production database. Hand Patrick
  the line; read-only queries and dry runs are allowed. Local dev and production
  share that database, so test against a throwaway Postgres in Docker loaded from
  `drizzle/*.sql`, with `DATABASE_URL` and the mail and storage variables overridden.
- After a production build in a checkout, delete `.next/dev` before `pnpm dev`: the old
  cache answers 404 on pages with an id in the address.
- See the app as another plan under `pnpm dev`: `/dev/plan?as=basic`, `explorer`,
  `globetrotter`, and `as=off` to stop.
- The original demo photos are in `C:\Users\pr\Pictures\vacation-timeline-demo`.
- The daily job writes notifications also when `PUSH_SEND` is off: never call it locally
  against the shared database.
- A family created on `/admin` starts on the Free plan: set it to Founder on
  `/admin` until plans are sold.
- `src/app/og-image.test.ts` stubs every component the root layout mounts.
- A client component must not import `src/lib/plans.ts` (it carries the prices).
- Playwright's WebKit on Windows draws thin text and ignores `interactive-widget`:
  neither is a defect.
- GitHub often has no arm64 Mac free, so the variable `IOS_RUNNER` is
  `macos-15-intel`.
- The signing repo is shared with EndoMonday, which is live in the App Store. The
  deploy key here is read-only. A new capability (push) changes the profile: that
  needs a temporary write key plus `MATCH_READONLY=false` for one run, both removed
  afterwards.
- iOS reads the association file from Apple's CDN at install:
  `https://app-site-association.cdn-apple.com/a/v1/vacationtimeline.com`.
- The App Store Connect version record is 1.0 and the build says 1.0.0
  (`mobile/package.json`): unverified whether they match.
- `scripts\push-dokploy-env.ps1` replaces the whole production env and signs
  everyone out. `pnpm dev` rewrites `next-env.d.ts` (never commit it).

## Open decisions waiting on Patrick

- App Store name "Family Vacation Timeline", yes or no?
- Personal extras (Explorer, Globetrotter) in the iPhone app: leave them out, sell
  them there as In-App Purchase too, or use the EU link with Apple's commission?
- The front page promises that nobody else sees a vacation. That is true for families
  that run themselves; for the current families a site admin sees everything. Keep
  the text, or add that?
- Minimum iOS version 17.0, fine or lower?
- Close GitHub issue 18 (prices are approved), yes or no?
- Is the Neon project on the Free plan (1 GB)? The database warning on `/admin` assumes so.
- Delete the leftover branch `chore/copy-apple-secrets-once` in EndoMonday, yes or no?

## Environment state

- No dev server, container or worktree of this project is needed.
- One Dokploy schedule on the memories app ("on-this-day push").
- The Cast receiver `946FD569` (Vacation Timeline) is published from Patrick's
  personal Google account.
