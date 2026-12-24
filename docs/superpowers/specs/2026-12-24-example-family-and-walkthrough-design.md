# "See it before you sign up": example family and walkthrough

Status: approved by Patrick 2026-12-24, including free licensed stock photos and the Holm family. Still open: whether it goes live before sign-up opens.

## Intent

A visitor sees the whole app, full of photos, before making an account. It works on the web and in the iPhone app. A short walkthrough explains the key features and can be replayed from "How it works". The example uses the real screens, so it cannot promise something the app does not do.

## Decided by the owner

- A full example account with images, a populated map and everything a user can see, before they create their own free, empty account.
- It works on iOS and on the web.
- A "How it works" question mark icon, top right, starts the walkthrough.
- Airportify is the model: intro, then the real app with example content, then "Account needed" when something needs an account.
- Already settled elsewhere: sign-up happens on the web only, and the app opens `/signup` in Safari (`docs/superpowers/specs/2026-12-23-free-app-and-subscriptions-design.md`).

## Proposed here

### The example

- It lives under `/demo`: timeline with globe, vacations, one vacation with photos and postcards, slideshow, map, countries and family. Passport and ranks join when they exist.
- A strip below the header carries an "EXAMPLE" badge: "This is the Holm family. They are made up. Yours starts empty and fills up with your own photos."
- Each page ends with one dark card holding the sign-up button.
- New vacation, Upload images and Add note open a sheet, "Account needed", with the sign-up button, "Log in" and "Not now".
- Left out: settings, upload, unsorted, admin, family switching, sign out, notifications and casting.
- The family: Maja and Jonas, their children Freja and Emil, and grandmother Inger. 24 vacations from 2008 to 2026.
- The story has a first trip as a couple, Skagen every few summers, one big trip overseas and one trip with grandmother only. That gives the people filter, shared countries and the wishlist something to show.
- About 110 photos: six vacations with 8 to 10 photos, the rest with 2 to 4. About 40 notes in different voices.

### The walkthrough

Full screen, "Skip" top right, progress dots, a full width "Next". Cream and dark steps alternate. Pictures are real pieces of the interface with example photos. No map or 3D code is loaded.

| Step | Small line | Headline | Picture |
|---|---|---|---|
| 1 | Your timeline | A trip down memory lane | Tilted polaroids on the year line |
| 2 | Globe and map | Every photo finds its place | Still globe with pins and one photo popup |
| 3 | Postcards | Turn the photo over | A postcard, front and back, with a note |
| 4 | Countries | Collect the world together | Map in the family's colours, stamps (passport later) |
| 5 | Slideshow | Dim the lights | A slideshow frame on a TV |
| 6 | Shall we start? | Look around, or make it yours | "Without an account" beside "With an account" |

- Step 6 has "Look around" (to `/demo/timeline`), the sign-up button and "Log in". Replayed by a signed-in user, it only has "Done".
- iPhone app, signed out: shown once on first launch. After that the app opens `/login`, which gains "See the example" and "How it works".
- Web: never opens by itself. The front page gets "Look around" and "How it works".

### Where "How it works" sits

- Signed out (`src/components/public/PublicHeader.tsx`): just left of "Log in". Icon only on phones, icon and text from `sm`.
- Signed in (`src/components/site/AppNav.tsx`): just left of the avatar, icon only, 44 px. The bar is already tight at `md`. It stays out of the avatar popup, whose content the owner has listed exactly.
- In the example: same place, with "Log in" where the avatar would be.

### While sign-up is closed

- `SIGNUP_OPEN` is read on the server (`src/lib/signup.ts`). A prebuilt page would freeze its value at build time.
- A small public route, `/signup/state`, answers `{ open }`. Until it says open, the button reads "Sign-up opens soon", the text the front page uses today.
- Both labels lead to `/signup`, which already explains the closed state. In the app the link opens Safari, as in `SignInForm`.
- No waiting list. It would collect email addresses before a privacy policy exists.

## Approaches

| | A. Real family in the database | B. Fixtures inside the query functions | C. `/demo` with fixtures into the same components |
|---|---|---|---|
| Access rules | Needs a viewer without a session. Every page, action and route must refuse it | A "demo" branch in every query, beside the real rules | Not touched. No viewer, no database, no R2 |
| Writes | Blocked one by one, a forgotten one is a hole | Same | Nothing to write to. Buttons ask for an account |
| Real screens | Yes | Yes | Yes, but links and buttons need a small switch |
| Bundled app (Phase C) | Needs network and sign-in changes | Queries are server only | Prebuilt pages, works offline except map tiles |
| Upkeep | Seed data in the shared production database | Two paths per query | Fixtures follow the types, the compiler finds drift |

**Pick: C.** A is the most literal, but it opens the one door the app is built to keep shut. Local dev and production also share one database. C costs small edits in about 12 components.

Showing the example on the real addresses (`/timeline` without a session) was also rejected. It would mix visitors into every page that starts from `getViewer()`.

**Images: `public/demo-photos/`, not R2.** The bucket is private and should stay so. Static files need no proxy and can ship inside the bundled app. The cost is repository size: at most 25 MB in total, checked by a test.

## Data and code

### Reused unchanged

- `GlobeOfMemories`, `PhotoDayRow`, `PostcardFront`, `CountriesView`, `FamilyView`, `SlideshowLauncher` and `SlideshowPlayer`.
- Pure logic: `person-filter.ts`, `active-family.ts` (`filterTripIds`), `trip-pin.ts`, `slideshow.ts`, `trip-search.ts`, `person-colors.ts`.
- Casting hides itself: without `CastProvider`, `useCast()` is null and `CastButton` draws nothing.
- Countries use tier `"view"`, which has no edit controls but still draws wishlist marks it is given.

### New

- `src/lib/demo/ids.ts`: ids start with `demo-`. Real ids are uuids, so they never collide, and `isUuid` in `access-policy.ts` rejects them on the server.
- `src/lib/demo/data.ts`: people, vacations, photos, notes and country marks, with fixed dates.
- `src/lib/demo/views.ts`: turns that data into the props the components take.
- `src/lib/demo/photos.json`: sizes, blurhash and credits, written by `scripts/build-demo-photos.mjs`. The script makes 400 and 1200 px WebP files and strips all metadata.
- `src/lib/timeline-build.ts`: the grouping now inside `getTimelineData`, moved out so both callers share it.
- `src/components/demo/`: `DemoProvider` (context with `ask()` and the `/demo` prefix), `AccountNeededSheet`, `DemoNav`, `DemoStrip`, `DemoCard`.
- `src/app/demo/`: a layout and one thin page per screen. Pages are prebuilt, vacations through `generateStaticParams`. Filters are read in the browser, because reading `searchParams` on the server would stop prebuilding.
- `src/app/demo/credits/page.tsx`, if the photo licences call for it.
- `src/components/walkthrough/`: `Walkthrough`, `steps.tsx`, `HowItWorksButton`, `intro-memory.ts` (localStorage, same pattern as `passkey-memory.ts`).
- `src/app/welcome/page.tsx` and `src/app/signup/state/route.ts`.

### Changed

- `src/lib/img-url.ts`: a `demo-` id gives `/demo-photos/<id>-400.webp` or `-1200.webp`. This one function covers every photo on screen.
- Links: `Timeline`, `TimelineView`, `VacationItems`, `PhotosMap`, `FlightProvider`, `TripTabs` and `PeopleFilter` use `tripHref(id)` or `useAppHref()`. Outside the example both return today's addresses.
- Write buttons: `VacationsOverview`, `CommentThread` and `PostcardBack` call `ask()` instead of opening a form. `SavePhotoButton` is hidden, so stock files are not handed out.
- `src/app/page.tsx`: the iPhone app goes to `/welcome` instead of `/login`. A failed sign-in link still goes to `/login?error=link`.
- `src/app/login/page.tsx`, `PublicHeader.tsx`, `Landing.tsx`, `AppNav.tsx`: the new links and the button.
- `Landing.tsx` says in a comment that the pictures are drawings and no family's photo is ever shown. That stays true, but the comment must mention the example.
- `src/components/push/PushBridge.tsx`: quiet on `/demo` and `/welcome`, as on `/login`.
- `next.config.ts`: every path outside its short exception list is sent as `no-store`, which would include the example photos. They need their own long cache rule.

### Side effects

- **Version gate**: `UpdateBanner` is mounted in the example too. The bundled app leaves it out, as the roadmap plans.
- **Search engines**: the whole site is `noindex` today (`src/app/layout.tsx`). `/demo` and `/welcome` keep that for good, even if the front page is opened up later.
- **Page weight**: photo thumbnails stay at 400 px, and the globe and maps load late as today. The fixtures must stay under 100 KB compressed.
- **iPhone build**: none needed. The app loads the live site.
- **App Review**: a reviewer sees content at once, but this probably does not replace a working login for review. Read guideline 2.1 live before submitting. VERIFY WHEN RUN

## Privacy and access rules

- No code under `src/app/demo`, `src/components/demo` or `src/lib/demo` may import `@/db`, `@/lib/access`, `@/lib/r2` or a server-only module.
- `access.ts`, `access-policy.ts`, `/api/img` and all server actions stay unchanged.
- Two locks on writes. The example never mounts a form. The server also refuses: every action except sign-up requires a signed-in viewer, and demo ids match no row.
- One gap to respect: someone already signed in who opens `/demo` has a real session, and `createTrip` needs no existing id. So the vacation form must never be mounted there. A test guards this.
- No real family photo, name or place from the database is used. No photo of a real person without written consent.
- Map tiles come from OpenFreeMap, as in the real app, so a visitor's browser contacts it. The privacy policy must say so.

## Tests

- `ids` and `img-url`: demo ids give static paths, uuids give the same addresses as today.
- `data`: unique ids, valid dates, every tag, cover and country key exists, every photo file exists in both sizes, total size under the limit, no GPS or EXIF left.
- `views`: any and all filters, unknown person ids, pins and photo counts.
- `timeline-build`: same result as before the move, with a tie on dates and a vacation without photos.
- Import guard: walks the imports from `src/app/demo` and fails on a forbidden module. It also fails on an ungated component that imports `@/actions/`.
- `intro-memory`: blocked storage breaks nothing. `signup/state`: only `"1"` is open.
- Navigation: `/demo/...` marks the right tab.
- By hand at 375 px and desktop: every page signed out with no request to `/api`, then once signed in.
- Photo times are the camera's wall clock stored as UTC, as in the real app. Fixtures use explicit UTC and tests assert UTC parts.

## Work split

The branches `wave1/nav` and `wave1/pickers` exist for work on the navigation and pickers. Start tasks 3 to 5 after they merge.

| Task | Owns | Needs |
|---|---|---|
| 1. Foundation | `src/lib/demo/ids.ts`, `src/lib/img-url.ts`, `DemoProvider`, `AccountNeededSheet`, `src/app/signup/state/` | nothing |
| 2. Family and photos | `src/lib/demo/data.ts`, `views.ts`, `photos.json`, `public/demo-photos/`, the photo script, `timeline-build.ts`, `queries.ts` | 1, photo answer |
| 3. Shared components | the link and write-button components listed under Changed | 1, wave 1 |
| 4. Example pages | `src/app/demo/`, `DemoNav`, `DemoStrip`, `DemoCard`, `src/lib/nav.ts`, `next.config.ts`, `PushBridge.tsx`, import guard | 1, 2, 3 |
| 5. Walkthrough | `src/components/walkthrough/`, `src/app/welcome/`, `src/app/page.tsx`, `login/page.tsx`, `PublicHeader`, `Landing`, `AppNav` | 1, wave 1 |
| 6. Joining up | full check, phone check, `CLAUDE.md` | all |

Tasks 2, 3 and 5 can run at the same time. Task 2 can start with plain coloured pictures while the photos are chosen.

## Questions only the owner can answer

1. **Where do the photos come from?**
   - a) Free licensed stock: places, food, and people from behind or far away, with credits. **Recommended.** Nobody's privacy is involved. Read each licence when choosing, because a photo licence does not prove that a recognisable person agreed.
   - b) Your own photos without people. The most genuine, and no licence question. You pick them, and the script strips the location data.
   - c) AI made. The same family can appear throughout, but it can look false in an app about real memories. It must be labelled, and must not resemble real people.
2. **May the example go live before sign-up opens?**
   - a) Yes, with "Sign-up opens soon" on the button. **Recommended.** You can test it in TestFlight, and invited relatives see it too.
   - b) No, keep it on a branch until sign-up opens.
3. **Is "the Holm family" (Maja, Jonas, Freja, Emil, Inger) fine?** Recommended: yes, unless one of the names belongs to a relative or friend.

