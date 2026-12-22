# Chromecast Implementation Plan

> **For agentic workers:** built as four parallel streams with separate file ownership, each briefed through the agentic-patterns implementation brief.

**Goal:** Cast the timeline, vacations, photos and slideshows from the iPhone app and Chromium browsers to a TV, with slideshows that keep running when the phone locks.

**Architecture:** The TV loads a plain page at `/cast`, gets a short-lived pass from the phone over the Cast channel and reads its content itself from `/api/cast`. One sender interface in the web app has a browser and an iPhone implementation.

**Tech Stack:** Next.js 16 route handlers, plain JavaScript on the TV, Google Cast web sender and iOS sender SDKs, Capacitor 8, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-22-chromecast-design.md`

## Global Constraints

- The contract is `src/lib/cast/protocol.ts`. No stream changes it; a wrong contract is reported.
- No new npm dependency in the web app, no `@capacitor/*` there. No database change, no new environment variable.
- The TV page: no React, no Tailwind, no oklch, no recent syntax; nothing external but Google's receiver SDK.
- The pass: 12 hours, UTC, works only under `/api/cast/`, never in a URL, never logged.
- No unsorted photo and no original file reaches the TV.
- UI copy says "vacation". No em or en dashes anywhere.

## Review Focus

1. A pass for a removed member, or a vacation no longer shared: refused at once (Task 1).
2. A photo that fails to load mid-show: skipped, the show goes on; all failing ends it, no endless loop (Task 2).
3. A second person's phone takes over: nothing of the first person's content or state reaches it (Task 2).
4. The phone returns after an hour: the remote shows the running show and does not send `show` or `play` over it (Task 3).
5. An installed app build without the plugin: no button, no error (Task 3).

### Task 1: Pass and server reads

**Files:** create `src/lib/cast/pass.ts`, `src/lib/cast/queries.ts`, `src/lib/cast/request.ts`, `src/lib/image-response.ts`, `src/app/api/cast/**`; modify `src/lib/access.ts` (add `viewerForUserId(userId): Promise<Viewer | null>`), `src/app/api/img/[id]/[size]/route.ts` (use the shared streaming); tests beside the pure files.

- [ ] `signPass(userId, secret, now): { pass, expiresAt }` and `readPass(pass, secret, now): { userId, expiresAt } | null`. HMAC-SHA256 with a key derived from the auth secret for the purpose "memories-cast-v1", constant-time compare. Tests: round trip, expired at exactly 12 h, changed payload, changed signature, other secret, garbage, empty.
- [ ] Every read: header, `readPass`, `viewerForUserId`, then the existing visible-only helpers. No pass or a bad one: 401. Not visible: 404, the same as missing.
- [ ] The slideshow read uses `shuffle`, `buildVacationScreens` and the queries in `slideshow-queries.ts` unchanged; bad parameters are 400.
- [ ] Unsorted photos (`tripId` null) are 404 on the photo and image reads, for super admins too.

### Task 2: The TV page

**Files:** create `public/cast/index.html`, `public/cast/cast.css`, `public/cast/core.js` (pure), `public/cast/main.js`, `src/lib/cast/tv-core.test.ts`; modify `next.config.ts` (rewrite `/cast`).

- [ ] `core.js`: a reducer over messages, clock ticks, image results and sender changes, returning the next state and effects (fetch, send, close). It decides order, timer, end screen, take-over, and closing (10 minutes after the end or 30 minutes without a show, both only with no phone).
- [ ] `main.js`: Cast SDK with `disableIdleTimeout`, fetches with the pass, blob URLs released when off screen, next slide preloaded, plain fade.
- [ ] Vitest for core, including Review Focus 2 and 3. A headless browser run with a fake SDK plays a show to its end after the phone has left.

### Task 3: Sender and screens in the web app

**Files:** create `src/lib/cast/sender.ts`, `src/lib/cast/browser-sender.ts`, `src/lib/cast/app-sender.ts`, `src/lib/cast/remote-core.ts` and tests, `src/components/cast/**`; modify the app layout, `Timeline`/`TimelineView`, `TripOverview`, `PhotoDetail`, `SlideshowLauncher` and the two slideshow pages.

- [ ] `CastProvider` in the app layout, given whether the viewer may cast (`CAST_OPEN_TO_EVERYONE` or super admin). `CastButton`, `CastBar`, `CastRemote`.
- [ ] On connect: fetch a pass, `hello`, `status`; then `show` only when the TV reports no running show. Renew under 6 hours.
- [ ] Timeline sends the vacation nearest the middle 300 ms after scrolling settles. A running show is never replaced by browsing.
- [ ] Start slideshow plays on the TV when connected, else as today.

### Task 4: The iPhone plugin

**Files:** `mobile/**` and, only if the build needs it, `.github/workflows/ios.yml`.

- [ ] A local Swift package plugin `MemoriesCast` with the methods and events in the contract, on Google's SDK through Swift Package Manager. Discovery starts at the first tap, and at launch only when it was started before.
- [ ] Info.plist: `NSLocalNetworkUsageDescription` "Find your TV to show your photos on it"; `NSBonjourServices` `_googlecast._tcp` and `_946FD569._googlecast._tcp`.
- [ ] It is proven to compile only by the CI build.

### Task 5: Integration (orchestrator)

- [ ] Merge the streams into `feat/chromecast`, review the pass and the reads separately, run `pnpm verify`, then a smoke of the running app against `/api/cast` and the TV page.
- [ ] `CLAUDE.md` gets a Cast section.
- [ ] Merging to `main` deploys to production: only on Patrick's word. Then the real TV test, publishing in the Cast console and `CAST_OPEN_TO_EVERYONE`.
