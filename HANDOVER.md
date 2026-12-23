# HANDOVER.md

## Scope

Vacation Timeline as a free iPhone app in the App Store, with subscriptions sold
later with Stripe on the web. Plan:
`docs/superpowers/specs/2026-12-23-free-app-and-subscriptions-design.md`. Long view:
`docs/ios-roadmap.md` (its company-first and In-App Purchase order no longer
holds). Facts a session needs: `CLAUDE.md`.

## TLDR of session outcome

- **Done, live on the web**: the new name and address, front page, sign-up (closed
  with `SIGNUP_OPEN` unset), families that run themselves, subscriptions page.
- **Done, live on the web**: one active family at a time (Settings, My family, and
  the avatar menu), any or all people in the filter, picker sheets on phones.
- **Done, live on the web**: passkey offer after a login by mail, a six-digit code
  in the sign-in mail, one Settings page with tabs, casting for everyone.
- **Done, live on the web**: a full mobile sweep (safe areas, touch sizes, press
  feedback, toasts, dialogs, photo viewer, slideshow and map sideways).
- **Waiting for a new iPhone build**: the launch screen with the app's own mark, and
  dark status bar text. Everything else in the app comes from the live site.
- **Not proven**: casting on a real TV (the receiver is published), and whatever
  only a real iPhone shows (list below).
- **Not started**: notifications in the iPhone app, account and family deletion,
  the bundled app, the App Store listing, Stripe.

## Prioritized next steps

1. Take Patrick's fixes from testing the live site and the current TestFlight app.
   Ask how casting to the TV went.
2. Ask Patrick to run the cleanup of old notification subscriptions (see Gotchas):
   write it as a tested script with a dry run first, hand over the line.
3. When the fixes are live, build the final TestFlight version from main and let
   Patrick go through the real iPhone list.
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
8. Open sign-up with `SIGNUP_OPEN=1` when 5 and 6 are live.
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
  page, until those rows are deleted.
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
- A family created on `/family` starts on the Free plan: set it to Founder on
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
- Delete the leftover branch `chore/copy-apple-secrets-once` in EndoMonday, yes or no?

## Environment state

- No dev server, container or worktree of this project is needed.
- One Dokploy schedule on the memories app ("on-this-day push").
- The Cast receiver `946FD569` (Vacation Timeline) is published from Patrick's
  personal Google account.
