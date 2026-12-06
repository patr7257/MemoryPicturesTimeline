# iOS Shell on TestFlight Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Put a signed "Memories" build that loads the live site on Patrick's iPhone through TestFlight, built on GitHub Actions without a Mac.

**Architecture:** A standalone `mobile/` Capacitor 8 package whose webview loads `https://memories.patrickrobel.dk`; the Xcode project is generated once on CI and committed; fastlane match signs from the existing signing repo; the site serves an AASA file and a `/app/link` page so sign-in lands in the app.

**Tech Stack:** Capacitor 8, fastlane (match, TestFlight), GitHub Actions macOS runners, App Store Connect API, Next.js route handlers.

**Spec:** `docs/superpowers/specs/2026-12-06-ios-shell-and-family-accounts-design.md`

Templates live in `C:\Users\pr\repos\1-Personal\EndoMonday` (written below as `EndoMonday:<path>`). Read `C:\Users\pr\.claude\reference\ios-ready-app-notes.md` for the step you are on before doing it.

## Global Constraints

- Bundle id `dk.patrickrobel.memories`, app name `Memories`, server `https://memories.patrickrobel.dk`, rpID `memories.patrickrobel.dk`. None of these change.
- Signing repo `patr7257/endomonday-signing` is shared with a live App Store app. Match runs read-only. Exactly one run may write, to create the Memories profile, with `force` off and `app_identifier` listing only `dk.patrickrobel.memories`. Never `match nuke`.
- No secret value in the repo, a log or chat. Team ID comes from the secret `APPLE_TEAM_ID` and the env of the same name.
- `mobile/` is not a pnpm workspace member: no `pnpm-workspace.yaml`, own lockfile. The Dockerfile and root `package.json` do not change for it.
- macOS minutes cost about ten times Linux: builds run only on a pull request labelled `ios-build`. Never `macos-latest`.
- Versions and Apple rules age: check the Capacitor 8 pins, the Xcode floor and the runner image names live before writing them.
- Steps marked PATRICK are his, in wizard mode: one step per reply, then stop.
- GitHub calls use `GH_CONFIG_DIR=C:\Users\pr\.config\gh-personal` (account `patr7257`).
- Never use an em dash or en dash. No git attribution lines. Draft pull requests.

## Review Focus

1. The site opened in Safari, not the app: `/app/link` must sign in on the web exactly as today (Task 6 test on the page's decision function).
2. `APPLE_TEAM_ID` unset on the server: the AASA route answers 404, never a file with an empty app id (Task 1 test).
3. The shell with no network at launch: the offline page shows, with a retry (Task 2, checked on the device).
4. A match run that would write to the EndoMonday identifiers: the Fastfile lists one identifier and the workflow fails when `MATCH_READONLY` is not exactly `false` or unset (Task 4 review).
5. The push service worker registering inside the shell: skipped by the shell check (Task 6 test).

---

### Task 1: AASA route

**Files:** Create `src/lib/aasa.ts`, `src/lib/aasa.test.ts`, `src/app/.well-known/apple-app-site-association/route.ts`. Template: EndoMonday:`apps/server/src/apple-app-site-association.ts`.

**Interfaces, produces:** `export const IOS_BUNDLE_ID = "dk.patrickrobel.memories"`; `export function buildAasa(teamId: string | undefined): object | null` (null without a team id matching `/^[A-Z0-9]{10}$/`).

- [ ] Failing tests: with team id `ABCDE12345` the result has `webcredentials.apps` equal to `["ABCDE12345.dk.patrickrobel.memories"]` and one `applinks` detail whose components are exactly `[{ "/": "/app/link" }]`; undefined, empty and lowercase team ids give null.
- [ ] Implement; the route answers the JSON with `content-type: application/json`, or 404 when null. Check that Next serves a route under a dot folder (`pnpm build`, then request it from `pnpm start`); if not, serve it through a rewrite in `next.config.ts`.
- [ ] Commit `feat: apple app site association`. The production env key `APPLE_TEAM_ID` is added in Task 3.

### Task 2: The `mobile/` package, icon and offline page

**Files:** Create `mobile/package.json`, `mobile/capacitor.config.json`, `mobile/www/index.html`, `mobile/.gitignore`; modify `scripts/gen-app-icons.mjs` (also writes `mobile/resources/icon-1024.png`: 1024 px, opaque, no alpha, flattened on the icon's background colour) and its test if one exists.

- [ ] `package.json`: name `memories-mobile`, private, `@capacitor/core`, `@capacitor/ios`, `@capacitor/app` and dev `@capacitor/cli`, exact versions of the newest Capacitor 8 (check live; EndoMonday pins 8.6.0). Script `sync`: `cap sync ios`.
- [ ] `capacitor.config.json`: `appId`, `appName`, `webDir: "www"`, `server: { "url": "https://memories.patrickrobel.dk", "errorPath": "index.html" }` (confirm `errorPath` in the Capacitor 8 docs), `ios: { "contentInset": "never" }`.
- [ ] `www/index.html`: "Memories needs a connection" with a "Try again" button that loads the server URL. Inline style only, the app's warm background.
- [ ] Run the icon script; confirm with sharp metadata that the PNG is 1024 by 1024 with `hasAlpha` false.
- [ ] Commit `feat: capacitor shell package`.

### Task 3: Apple setup and secrets

**Files:** Create `scripts/ios-setup.mjs`, `scripts/ios-setup.test.mjs` from EndoMonday:`scripts/ios-setup.mjs` and its test (invoke the `node-scripts-101` skill first). Keep phases: bundle id with Associated Domains, and `testers` (internal group "Patrick" with his Apple ID from an env value, never hard-coded). Drop the extension, push and Sign in with Apple phases.

- [ ] Port the script and its test; `pnpm test:scripts` passes.
- [ ] PATRICK: confirm he wants the secrets copied from EndoMonday (the spec's default) or a new Team key made by hand.
- [ ] Copy path: he creates a fine-grained token limited to `patr7257/MemoryPicturesTimeline` with "Secrets: read and write", one day expiry, and enters it in a masked box as the EndoMonday secret `MEMORIES_SECRETS_TOKEN`. A one-off `workflow_dispatch` workflow on a branch of EndoMonday runs `gh secret set` for `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8`, `APPLE_TEAM_ID`, `MATCH_PASSWORD`, each from its own secret through an env var and stdin, with no echo. (A dispatch needs the workflow on EndoMonday's default branch: use a `pull_request` trigger on that branch instead, as the notes describe.) Afterwards: close that pull request, delete the token secret, ask Patrick to revoke the token.
- [ ] Verify with `gh secret list -R patr7257/MemoryPicturesTimeline` that the five names exist.
- [ ] Deploy key: generate an ed25519 key pair in the scratchpad, add the public half to `patr7257/endomonday-signing` READ-ONLY (`gh repo deploy-key add` without `--allow-write`, title "memories-ci"), set the private half as this repo's secret `MATCH_DEPLOY_KEY`, delete both files. The signing repo is shared with a live App Store app, so read-only is enforced on GitHub, not only in this repo's Fastfile.
- [ ] For the single signed run that creates the Memories profile (Task 4): add a second, temporary key with write access (title "memories-ci-write-once"), put its private half in `MATCH_DEPLOY_KEY`, run, then delete that deploy key from the signing repo and put the read-only key back in the secret. Confirm with `gh repo deploy-key list` that only the read-only key remains.
- [ ] Set the secret `TESTFLIGHT_TESTER` (`email,First,Last`; Patrick enters it in a masked box). Without it the testers step is skipped with a notice.
- [ ] Run the bundle id phase from CI (Task 4's workflow) or locally only if the key values are available without printing them.
- [ ] PATRICK: create the app record in App Store Connect (web UI only), name of his choice, bundle id `dk.patrickrobel.memories`, SKU `memories`.
- [ ] PATRICK: add `APPLE_TEAM_ID` to the Dokploy env of the app (he enters the value; the Team ID also equals the bundle id's `seedId`). Then check `https://memories.patrickrobel.dk/.well-known/apple-app-site-association` and Apple's copy at `https://app-site-association.cdn-apple.com/a/v1/memories.patrickrobel.dk`.
- [ ] Commit `feat: ios setup script`.

### Task 4: CI, the Xcode project and the first signed upload

**Files:** Create `.github/workflows/ios.yml` from EndoMonday:`.github/workflows/ios.yml`, `mobile/fastlane/Fastfile` and `Appfile` from EndoMonday:`apps/mobile/fastlane/`, `mobile/Gemfile` if EndoMonday has one; later the generated `mobile/ios/` and a hand-written `mobile/ios/.gitignore` (copy EndoMonday:`apps/mobile/ios/.gitignore`).

- [ ] Workflow: `pull_request` to `main` with types opened, synchronize, reopened, labeled, paths `mobile/**` and the workflow file; the `ios-build` label gate and concurrency group as in the template; `runs-on: ${{ vars.IOS_RUNNER || '<pinned image checked live>' }}`; Xcode selection as in the template with the current floor. No web build step: `pnpm install` in `mobile/`, then `cap sync ios`. Remove everything about the static export, Live Activity, recorder plugin and Google.
- [ ] Generation step: when `mobile/ios/App/App.xcodeproj/project.pbxproj` is missing, `cap add ios`, set `ITSAppUsesNonExemptEncryption` false, `NSCameraUsageDescription` ("Take a photo to add to a vacation") and `NSPhotoLibraryUsageDescription` ("Choose photos to add to a vacation") with PlistBuddy, add the `webcredentials:memories.patrickrobel.dk` and `applinks:memories.patrickrobel.dk` associated domains entitlement, the URL scheme `memories`, install the 1024 icon, upload the folder as artifact `ios-project`, and stop before signing.
- [ ] Open the draft pull request, add the label, download the artifact with `gh run download`, commit `mobile/ios` plus the hand-written `.gitignore`. Read the diff of the plist and entitlements before committing.
- [ ] Fastfile: lane `beta` as the template minus the extension: `app_identifier: ["dk.patrickrobel.memories"]`, version from `mobile/package.json`, `output_name: "Memories.ipa"`, `readonly` unless the repository variable `MATCH_READONLY` is `false`, and `force: false` always.
- [ ] The app record must exist before this step (the generation run registers the bundle id; Patrick then creates the record, Task 3). Install the temporary write key (Task 3), set the variable `MATCH_READONLY=false`, push, watch the run with `gh run watch` in the background. Expected: match creates one profile for Memories and reuses the certificate, the build uploads. Then delete the variable, remove the write key, and confirm with `gh api` on the signing repo that the commit added only the Memories profile (match may also touch `match_version.txt` and `README.md`) and changed nothing under the EndoMonday identifiers.
- [ ] Run the `testers` phase. PATRICK: install the build from TestFlight and report what he sees.
- [ ] Commit along the way; final commit `feat: ios build and testflight upload`.

### Task 5: Passkey sign-in in the shell

- [ ] PATRICK: in the TestFlight build, sign in with his existing passkey. Report the result.
- [ ] If it works: record PROVEN in `docs/ios-roadmap.md` and in `C:\Users\pr\.claude\reference\ios-ready-app-notes.md`.
- [ ] If it fails: add `@capgo/capacitor-passkey` (version whose `Package.swift` accepts the Capacitor in use), and on the login page call the native ceremony through `window.Capacitor.nativePromise` when inside the shell, with origin `https://memories.patrickrobel.dk`. Pattern: EndoMonday:`apps/web/src/lib/device-auth.ts`. The server side does not change. New build, PATRICK retests. This is a stop-and-report point: if the fallback needs server changes, bring it back to Patrick before building them.

### Task 6: Magic link into the app, and no push worker in the shell

**Files:** Create `src/lib/app-shell.ts`, `src/lib/app-shell.test.ts`, `src/app/app/link/page.tsx`; modify `src/lib/auth.ts` or `src/lib/email.ts` (where the magic link URL is built), and the component that registers `public/sw.js`.

**Interfaces, produces:** `export function isAppShell(win: { Capacitor?: { isNativePlatform?: () => boolean } } | undefined): boolean`; `export function appLinkTarget(token: string | null, callbackURL: string | null): { verifyUrl: string; schemeUrl: string } | null` (null without a token; `callbackURL` is accepted only when it starts with a single `/`; the verify URL is Better Auth's own magic link verify path, the scheme URL is `memories://app/link?token=...`).

- [ ] Failing tests: `isAppShell(undefined)` false, with `isNativePlatform: () => true` true; `appLinkTarget(null, null)` null; a token with `callbackURL` `//evil.example` falls back to `/timeline`; the token is URL-encoded in both URLs.
- [ ] The sign-in mail links to `/app/link?token=...`. The page: inside the shell it goes straight to the verify URL; in a browser it shows two buttons, "Continue here" (the verify URL, today's behaviour) and "Open in the app" (the scheme URL). The token is not consumed by loading the page. Read how Better Auth's magic link plugin builds and verifies its URL before changing it (context7 or its source in `node_modules`), and keep its expiry and single use.
- [ ] The shell handles `appUrlOpen` (`@capacitor/app`) for both the universal link and the scheme by loading the verify URL in the webview. Because the shell loads the remote site, this listener lives in the site's client code behind `isAppShell`.
- [ ] The service worker registration is skipped when `isAppShell(window)`.
- [ ] Break test for the shell check, then restore. Test files, typegen, type-check.
- [ ] Merging this deploys production: draft pull request, Patrick decides. After deploy and a new build, PATRICK: request a sign-in mail on the phone and report which button path works.
- [ ] Commit `feat: sign-in mail opens the app`.

### Task 7: Documents

- [ ] `CLAUDE.md`: a "Native iPhone shell" fact (where it lives, how a build is started, the match rule, the AASA route, `/app/link`). `docs/ios-roadmap.md`: Phase A steps marked with what was proven, the three settled open decisions moved to "Decisions made". The notes file: what was PROVEN or failed for passkeys in a webview and the direct universal link.
