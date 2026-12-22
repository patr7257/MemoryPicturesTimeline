# Chromecast and Google TV: design

## Intent

Patrick wants to show Memories on a TV when people are gathered, usually the
family: walk through the timeline and, mainly, run slideshows. The phone is the
remote. A slideshow started from the phone must keep running when the phone's
screen turns off. It should work from the iPhone app and, where the browser
allows it, from the web app, on any Wi-Fi, with a Google TV box or an old
Chromecast dongle.

## Decided by Patrick (2026-12-22)

- Approach: the TV follows the phone (approach A below), on the condition that
  a slideshow keeps running with the phone locked.
- Both senders: the iPhone app and the web app.
- Both kinds of device: Google TV box mainly, old dongle sometimes.
- It must work on any Wi-Fi, not only with one registered device.
- The Cast receiver is registered: name FamilyMemories, application id
  `946FD569` (public, not a secret), URL
  `https://memories.patrickrobel.dk/cast`, not published.
- No TV is available now. Building goes ahead; the TV test comes later.

## Approaches

- **A. The TV follows the phone (chosen).** The TV opens its own Memories page
  with layouts made for a TV. The phone sends short messages ("show this
  vacation"), the TV fetches the content itself. More to build than B.
- **B. Slideshows and single photos only.** Smallest, but browsing the timeline
  would not reach the TV.
- **C. The real app pages on the TV.** Covers every page, but phone layouts look
  wrong on a TV, the map may be slow on old devices, and the TV would need much
  wider access to the account.
- A true mirror of the phone screen was ruled out: it stops when the phone locks.

## Goals

1. A Cast button in the iPhone app, and in the web app in Chromium browsers on a
   computer or Android. When it shows is described under The Cast button.
2. Slideshows (photo and vacation) run entirely on the TV: order, timing and
   image loading. The phone can lock, leave or close the app.
3. The timeline, a vacation and an opened photo on the phone show on the TV.
4. Opening the app again shows a remote for what the TV is doing.

## Non-goals

- Casting from a browser on an iPhone (Google does not support it).
- AirPlay, Samsung and LG sets without Google Cast.
- The map, the globe and countries on the TV. Possible later.
- The 3D projector on the TV. The TV always uses the plain fade.
- Sound, video, a Google TV app, guest mode.

## Must never happen

- Account, upload, unsorted photos, family or admin content on the TV.
- A photo reachable without a valid pass.
- A slideshow stopped or changed because someone browses on the phone.

## What the user sees

- **Not casting:** a Cast button on the timeline, vacation, photo and slideshow
  screens. A tap opens the normal device picker.
- **Casting:** a slim bar above the bottom tabs (below the top bar on a computer):
  "On <device name>", what is showing, and Stop casting.
- **Timeline:** the TV shows the vacation nearest the middle of the phone's
  screen: cover, title, dates, place, people, and its neighbours at the sides.
  It moves once scrolling settles (about 300 ms).
- **Vacation:** the TV shows its title and a grid of its photos.
- **Photo:** the TV shows the photo full screen with date and place, and its
  notes when "show info" is on in the slideshow settings.
- **Any other page:** the TV keeps what it last showed.
- **Slideshow:** Start plays on the TV instead of the phone. The phone shows the
  remote: current photo, previous, pause, next, stop. While it plays, browsing
  the app does not change the TV; the bar leads back to the remote. Stop returns
  the TV to following the phone.
- **End of a slideshow:** an end screen on the TV with Replay on the remote. With
  no phone connected the TV page closes itself 10 minutes later.
- **No phone connected and no slideshow:** the page closes after 30 minutes. A
  paused slideshow counts as no slideshow here.

### The Cast button

- **Browser:** shows only when a Cast device can be reached.
- **iPhone app:** always shows for people who may cast. iOS asks for the local
  network permission on the first tap, and a refused permission cannot be told
  from no TV in reach, so hiding the button would leave no way to explain it. A
  tap that finds nothing explains where to turn the permission on.
- **Until casting is proven on a real TV and published:** super admins only, on
  both platforms. The site is live in every installed app, so a hidden receiver
  alone would not hide the button on an iPhone. One constant in the code opens
  it to everyone.

## How it works

### The TV page

Plain files in `public/cast/` (HTML, CSS, JavaScript) served at `/cast` by a
rewrite, outside the Next.js app. Old dongles may run an old browser, so it uses
no React, no Tailwind, no oklch colours and no recent syntax. It loads Google's
receiver SDK from Google and nothing else from outside. Until a phone sends a
pass it shows only the Memories name.

The idle timer is switched off (`disableIdleTimeout`), because Google otherwise
closes a page that plays no media. The page applies its own limits (above).

The logic (current view, timer, next slide, when to close) is a pure module,
tested with Vitest. The page and the SDK are a thin layer around it.

### Messages

Namespace `urn:x-cast:dk.patrickrobel.memories`, JSON, with a version number.

- Phone to TV: `hello` (pass, and whether it was automatic), `show` (timeline, vacation or photo, ids only),
  `play` (slideshow kind, scope, settings, seed), `control` (pause, resume,
  next, previous, replay, stop), `status` (ask for the state).
- TV to phone: `state` (view, slide position and count, current photo id,
  playing, ended, pass expiry) after every change and on request; `error`.

The page keeps one active phone and sends state only to that one. A `hello` is
automatic when it comes from a resumed session, a page load or a renewed pass; it
is not when the person just picked the TV or pressed Take over. Once the pass is
checked:

- The same person is always accepted, and a running slideshow is kept.
- Another person who asked for it takes over; content loaded with the first pass
  is dropped.
- Another person's automatic `hello` is accepted only when there is no slideshow
  and no active phone is connected. Otherwise nothing changes on the TV.

A phone that is refused, replaced, or sends anything else while another phone is
active is told `taken_over`. Its remote closes and its bar reads "Someone else is
using <device name>", with Take over and Stop casting. Stop casting then only
disconnects that phone; it stops the TV page only for the phone that is using it.

The active phone is obeyed while its renewed pass is checked, and a check that
fails on the network leaves the old pass in use until it runs out.

### When the network drops

A slide is skipped only when its photo is gone (404) or cannot be decoded. When
nothing comes back, or the server fails, the TV keeps what is on the screen and
tries again after 1 second, doubling to 30, until the pass runs out. The same goes
for a slideshow list or a view that did not load. When every photo is gone the
slideshow ends.

### The pass

- `POST /api/cast/pass` for a signed-in viewer returns a signed value: user id,
  purpose "cast", expiry in 12 hours (UTC). Signed with an HMAC key derived from
  the existing auth secret. No new table, no new environment variable.
- It is read-only and works only under `/api/cast/`. It is never a session.
- Every request resolves the viewer again through the existing access rules, so
  a removed member or a vacation no longer shared stops working at once.
- The page keeps it in memory only and sends it in the Authorization header,
  never in a URL. Images are therefore fetched and shown as blob URLs, released
  when they leave the screen.
- A connected phone renews it when under 6 hours remain. When it runs out with
  no phone, the TV shows "Open Memories on your phone to continue".
- Accepted limit: Stop casting makes the TV forget the pass, but one already
  copied off the TV would work until it expires.

### Server reads

Under `/api/cast/`, all limited to vacations the viewer may see, all without
unsorted photos: timeline, one vacation, one photo, slideshow, and images in 400
and 1200 only (never the original). The slideshow read takes kind, scope,
settings and seed and returns the slides already in order, using the rules in
`src/lib/slideshow.ts` and `src/lib/slideshow-queries.ts`. The phone and TV
therefore always agree on the order.

`src/lib/access.ts` gets one addition: resolving a viewer from a user id. Image
streaming is shared with `/api/img`, not copied.

### The senders

One interface in the web app (available, connect, send, on message, on state,
disconnect) with two implementations:

- **Browser:** Google's web sender script, loaded only in Chromium browsers
  outside the iPhone shell.
- **iPhone app:** a small Capacitor plugin of our own in `mobile/`, around
  Google's official iOS SDK through Swift Package Manager. Not a third-party
  plugin: ours needs few calls, and it would sit in a signed app. The site calls
  it through the bridge as `AppLinkListener` does, with no `@capacitor/*`
  dependency in the web app. An older app build without the plugin shows no
  button.

The iPhone project gets the local network permission text ("Find your TV to show
your photos on it") and the two Bonjour service names Google requires. iOS asks
for the permission on the first tap on Cast, not when the app starts.

## Order of work

1. Pass, server reads and the TV page, driven by a fake phone in a headless
   browser.
2. Browser sender, Cast button, bar and remote.
3. The iPhone plugin and a TestFlight build.
4. The TV test (below), then publishing in the Cast console and opening the button
   to everyone.

Until step 4 the button is for super admins only (see The Cast button), so steps 1
to 3 can go live safely.

## How we know it works

- Unit tests: pass signing, expiry and tampering; access per role on every cast
  read; the TV logic (timer, end, take-over, closing); slide order from a seed.
- Headless browser: the TV page plays a slideshow to its end with the phone gone.
- **On a real TV, before publishing.** Not possible yet, so until then casting is
  built but not proven:
  1. Start a slideshow, lock the phone for 30 minutes, it still plays.
  2. Unlock, the remote shows the right photo and controls it.
  3. The same from Chrome on the PC, closing the tab.
  4. Both on the Google TV box and on the old dongle.

If test 1 fails on the idle timer, the fallback is to play a silent media item
behind the photos.

## Left to the builder

File names below `src/lib/cast/` and `src/components/cast/`, exact TV layout
within the app's warm look, message field names, retry timing.
