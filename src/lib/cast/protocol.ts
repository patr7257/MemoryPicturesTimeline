// The contract between the phone or browser (sender), the TV page
// (public/cast, plain JavaScript that mirrors these shapes) and the reads under
// /api/cast. Types and constants only. Design:
// docs/superpowers/specs/2026-12-22-chromecast-design.md

import type {
  SlideshowKind,
  SlideshowOrder,
  SlideshowPhoto,
  VacationScreen,
  VacationShow,
} from "../slideshow";

export const CAST_APP_ID = "946FD569";
export const CAST_NAMESPACE = "urn:x-cast:dk.patrickrobel.memories";
export const CAST_PROTOCOL_VERSION = 1;

export type CastView =
  // The vacation in the middle of the phone's timeline and its neighbours there.
  | { kind: "timeline"; tripId: string; prevId: string | null; nextId: string | null }
  | { kind: "vacation"; tripId: string }
  | { kind: "photo"; photoId: string; showInfo: boolean };

export type CastShow = {
  kind: SlideshowKind;
  // One vacation, or every visible vacation narrowed to a family and to these
  // people (empty: no narrowing; match "all": only where all of them were).
  scope: { tripId: string } | { personIds: string[]; familyId?: string; match?: "all" };
  order: SlideshowOrder;
  vacationShow: VacationShow;
  showInfo: boolean;
  // Seconds per slide, whichever kind.
  seconds: number;
  seed: number;
};

export type CastControl = "pause" | "resume" | "next" | "previous" | "replay" | "stop";

export type ToTv = { v: 1 } & (
  // auto: false only when the person just picked this TV or pressed "Take over";
  // true for a resumed session, a page load or a renewal. An automatic hello
  // never takes the TV from someone else.
  | { type: "hello"; pass: string; auto: boolean }
  | { type: "show"; view: CastView }
  | { type: "play"; show: CastShow }
  | { type: "control"; action: CastControl }
  | { type: "status" }
);

export type CastState = {
  view: CastView | null;
  show: {
    kind: SlideshowKind;
    index: number;
    count: number;
    // The first photo of the slide on screen, for the remote's thumbnail.
    photoId: string | null;
    title: string;
    playing: boolean;
    ended: boolean;
  } | null;
  // ISO, UTC. Null without a pass.
  passExpiresAt: string | null;
  // The TV's browser, to learn what old dongles run.
  userAgent: string;
  // Both missing from a TV page loaded before they existed.
  // The TV itself shows something else: another input, its screensaver, off.
  hidden?: boolean;
  // The video that keeps the TV's screensaver away is playing. While hidden:
  // whether it was when the TV left.
  awake?: boolean;
};

export type FromTv = { v: 1 } & (
  | { type: "state"; state: CastState }
  // taken_over: another phone is using the TV, and this one is not obeyed.
  | { type: "error"; code: "pass_invalid" | "not_found" | "load_failed" | "taken_over" }
);

// ---- HTTP. Every read sends "Authorization: Bearer <pass>". ----

// POST /api/cast/pass (signed-in session, not a pass)
export type CastPassResponse = { pass: string; expiresAt: string };
// GET /api/cast/me: checks the pass. viewerKey is stable per person and is not
// the user id; the TV compares it to tell a reconnect from a take-over.
export type CastMeResponse = { viewerKey: string; expiresAt: string };

export type CastTrip = {
  id: string;
  title: string;
  // Ready to show, for example "12 - 19 July 2019".
  dates: string;
  place: string | null;
  people: string[];
  coverPhotoId: string | null;
};
// GET /api/cast/trips?ids=a,b,c (at most 5; ids not visible are left out)
export type CastTripsResponse = { trips: CastTrip[] };
// GET /api/cast/trips/[id]
export type CastTripResponse = {
  trip: CastTrip;
  photos: { id: string; width: number; height: number }[];
};
// GET /api/cast/photos/[id]. line is the date and place, ready to show.
export type CastPhoto = SlideshowPhoto & { line: string | null };
export type CastPhotoResponse = { photo: CastPhoto };

export type CastSlide =
  | { key: string; kind: "photo"; photo: CastPhoto }
  | { key: string; kind: "vacation"; screen: VacationScreen; dates: string };
// GET /api/cast/slideshow?kind=&order=&vacationShow=&seed=&(tripId=|personIds=a,b&familyId=&match=all)
// settings: in place of what the phone asked for, for someone whose plan does not
// hold their own choice.
export type CastSlideshowResponse = { slides: CastSlide[]; settings?: Pick<CastShow, "showInfo" | "seconds"> };
// GET /api/cast/img/[id]/[size], size 400 or 1200.

// ---- The iPhone app's own plugin, called through window.Capacitor. ----

export const CAST_PLUGIN = "MemoriesCast";
// Native methods: getState(): CastSenderState; requestSession():
// { result: "connected" | "cancelled" | "no_devices" }; send({ message }) (a
// JSON string); endSession({ stopTv }) (true also stops the TV page, false only
// disconnects this phone).
// Native events: "castState" (CastSenderState), "castMessage" ({ message }).
export type CastSenderState = {
  // Discovery has started before, so iOS has asked for the local network.
  asked: boolean;
  // A device is in reach right now.
  available: boolean;
  connected: boolean;
  deviceName: string | null;
};
