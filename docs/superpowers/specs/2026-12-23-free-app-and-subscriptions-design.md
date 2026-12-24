# Free iPhone app first, subscriptions on the web

Status: approved by Patrick 2026-12-23. Replaces the In-App Purchase, RevenueCat and "register the
company first" parts of `docs/ios-roadmap.md`.

## Intent

Anyone can start a private family timeline, for free, in a real iPhone app and
on the web. Later, families pay for room and people pay for extras, through
Stripe on the web. Patrick's home address must not become public on the way.

## Decided by Patrick

- The first App Store version is free and sells nothing. Anyone can start a
  family.
- Free family: 5 vacations with 5 photos in each, 2 people. No video. (First 10
  vacations; changed 2026-12-24, when every plan got a number of people and vacations.)
- Name: "Vacation Timeline", with "Vacations" under the phone icon.
- Product domain: `vacationtimeline.com`. Moves before open sign-up, because
  passkeys are tied to the domain.
- Existing families keep the founder plan for good: the limits of Max, and
  every personal extra for the people in them.
- The owner of the app sees only numbers for families they are not in.
- A vacation is seen by its creator, the people tagged on it and those it is
  shared with, in new families too.
- Every family has at least one admin. Someone who deletes their account
  chooses whether their photos stay. When the last admin deletes their account,
  the family is deleted with everything in it, images included.
- The app is for showing and enjoying photos, not for backup, and says so.
- Two kinds of subscription with three tiers each: family (room) and personal
  (extras). The middle tier is highlighted.
- The web has a public front page with Log in as a dialog. The old address
  redirects to the new one.
- Order: web first, then the domain, then the bundled app, then the App Store.

## Proposed here

- Sign-up happens on the web only; the iPhone app keeps its login page and
  opens `/signup` in Safari (Patrick, later the same day).
- Whoever creates a family is its admin and can appoint more. Admins invite
  and remove people; everyone creates vacations.
- A last admin is first offered to hand the role on. Going ahead lists what is
  deleted and asks for the family's name, because the others lose it too.
- The highlighted tier says "Recommended". "Most picked" waits until sales
  numbers prove it: an untrue popularity claim is misleading marketing.
- Tiers and prices in `src/lib/plans.ts`. The old 500 GB for 59 kr cost more to
  store when full than it brought in after moms and card fees, so Max is 80 GB
  and Plus 20 GB, which is plenty.
- "Sort later" photos count toward the free limit.

## Approaches

1. **Web first, then a bundled app (picked).** Each part is tested alone.
2. Submit today's shell early. Less work, real risk of a 4.2 rejection.
3. Everything at once. One switch for the family, no real use until the end.

## Work, in order

1. Move to `vacationtimeline.com`: site, passkeys, app links, sign-in mail and a
   new TestFlight build. First, so nobody new ever sees the old address.
2. Family admins, families unique per owner (names and colours are unique
   across the whole database today), owner sees numbers only.
3. Free limits on the server, HEIC uploads, account and family deletion, export.
4. Open sign-up behind a switch, privacy policy, terms, support page.
5. Bundled app with its own sign-in, then App Store review.
6. Stripe: checkout, customer portal, webhooks, entitlements for families and
   people, the legally required withdrawal function.

## Blocks

- **Opening sign-up** (`SIGNUP_OPEN=1`) waits for account and family deletion, a
  privacy policy, terms and a support page. Until then `/signup` says so.
- **Live payments** need a company, and the seller's address must be on the
  site (e-handelsloven § 7). A non-home address comes first. Test mode does not.
- **Personal extras in the iPhone app.** Guideline 3.1.3(f) lets a free app
  accompany paid web storage without In-App Purchase, as long as the app has no
  purchase and no call to buy. It does not cover extra features. Options: leave
  the extras out of the app, sell them there as In-App Purchase too, or use
  Apple's EU terms for outside links, with a commission. Open.
