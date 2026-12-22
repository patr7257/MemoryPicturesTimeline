import { beforeEach, describe, expect, it } from "vitest";

// A classic script for the TV's old browser: it puts its API on the global.
import "../../../public/cast/core.js";
import type { CastShow, CastSlide, FromTv, ToTv } from "./protocol";

/* eslint-disable @typescript-eslint/no-explicit-any */
const core = (globalThis as any).CastTvCore;

const MIN = 60_000;
const T0 = Date.UTC(2026, 0, 1, 12, 0, 0);
const EXPIRES = new Date(T0 + 12 * 60 * MIN).toISOString();

let state: any;
let effects: any[];
let now: number;

function dispatch(event: Record<string, unknown>) {
  const out = core.reduce(state, { now, ...event });
  state = out.state;
  effects = out.effects;
  return effects;
}
const of = (type: string) => effects.filter((e) => e.type === type);
const sent = (): { to: string; message: FromTv }[] =>
  of("send").map((e) => ({ to: e.senderId, message: e.message }));
const lastState = () => {
  const found = sent().filter((s) => s.message.type === "state").pop();
  return found && found.message.type === "state" ? found.message.state : null;
};
const screen = () => core.screen(state);

function msg(senderId: string, body: Record<string, unknown>) {
  return dispatch({ type: "message", senderId, message: { v: 1, ...body } as ToTv });
}
function hello(senderId: string, viewerKey: string, pass = "p-" + viewerKey) {
  dispatch({ type: "senderConnected", senderId });
  msg(senderId, { type: "hello", pass });
  const check = of("checkPass")[0];
  return () =>
    dispatch({ type: "me", requestId: check.requestId, status: 200, viewerKey, expiresAt: EXPIRES });
}

const show: CastShow = {
  kind: "photo",
  scope: { personIds: [] },
  order: "time",
  vacationShow: "selected",
  showInfo: true,
  seconds: 5,
  seed: 1,
};
function slides(n: number): CastSlide[] {
  return Array.from({ length: n }, (_, i) => ({
    key: "k" + i,
    kind: "photo",
    photo: { id: "ph" + i, tripTitle: "Trip " + i } as any,
  }));
}
function play(n: number, senderId = "a") {
  msg(senderId, { type: "play", show });
  const fetch = of("fetchSlides")[0];
  dispatch({ type: "slides", requestId: fetch.requestId, status: 200, slides: slides(n) });
}
const ready = () => dispatch({ type: "slideReady", token: screen().token });
const fail = () => dispatch({ type: "slideFailed", token: screen().token });
function wait(ms: number) {
  now += ms;
  return dispatch({ type: "tick" });
}
const leave = (senderId: string) => dispatch({ type: "senderDisconnected", senderId });

beforeEach(() => {
  now = T0;
  state = core.init("old dongle", T0);
  effects = [];
});

describe("pass", () => {
  it("shows only the name before a pass and says nothing to an unchecked phone", () => {
    hello("a", "anna");
    expect(screen().name).toBe("idle");
    expect(sent()).toEqual([]);
  });

  it("holds messages sent during the check and answers after it", () => {
    const ok = hello("a", "anna");
    msg("a", { type: "show", view: { kind: "vacation", tripId: "t1" } });
    expect(of("fetchView")).toEqual([]);
    ok();
    expect(of("fetchView")[0].view).toEqual({ kind: "vacation", tripId: "t1" });
    expect(sent().every((s) => s.to === "a")).toBe(true);
    expect(lastState()).toMatchObject({ passExpiresAt: EXPIRES, userAgent: "old dongle", show: null });
  });

  it("refuses a bad pass and leaves the running show alone", () => {
    hello("a", "anna")();
    play(3);
    dispatch({ type: "senderConnected", senderId: "x" });
    msg("x", { type: "hello", pass: "forged" });
    dispatch({ type: "me", requestId: of("checkPass")[0].requestId, status: 401 });
    expect(sent()).toEqual([{ to: "x", message: { v: 1, type: "error", code: "pass_invalid" } }]);
    expect(screen().name).toBe("slide");
  });

  it("treats a 401 on a read as the pass being over, and resumes on a new one", () => {
    hello("a", "anna")();
    play(3);
    dispatch({ type: "unauthorized", pass: state.pass });
    expect(screen()).toMatchObject({ name: "message", text: "Open Memories on your phone to continue" });
    expect(sent()[0]).toEqual({ to: "a", message: { v: 1, type: "error", code: "pass_invalid" } });
    wait(MIN);
    hello("a", "anna", "new")();
    expect(screen()).toMatchObject({ name: "slide", index: 0 });
  });

  it("ignores a late 401 for a pass that was already replaced", () => {
    hello("a", "anna", "old")();
    hello("a", "anna", "new")();
    dispatch({ type: "unauthorized", pass: "old" });
    expect(screen().name).toBe("idle");
    expect(state.pass).toBe("new");
  });

  it("ends the pass at its expiry time", () => {
    hello("a", "anna")();
    leave("a");
    wait(12 * 60 * MIN - 1);
    expect(screen().name).toBe("idle");
    state = { ...state, noPhoneSince: now };
    wait(1);
    expect(screen().name).toBe("message");
  });
});

describe("views", () => {
  it("shows what was fetched, ignores a stale answer and reports not found", () => {
    hello("a", "anna")();
    msg("a", { type: "show", view: { kind: "vacation", tripId: "t1" } });
    const first = of("fetchView")[0];
    msg("a", { type: "show", view: { kind: "vacation", tripId: "t2" } });
    const second = of("fetchView")[0];
    dispatch({ type: "view", requestId: first.requestId, status: 200, data: { n: 1 } });
    expect(screen().name).toBe("idle");
    dispatch({ type: "view", requestId: second.requestId, status: 200, data: { n: 2 } });
    expect(screen()).toMatchObject({ name: "vacation", data: { n: 2 } });
    msg("a", { type: "show", view: { kind: "photo", photoId: "gone", showInfo: true } });
    dispatch({ type: "view", requestId: of("fetchView")[0].requestId, status: 404 });
    expect(screen()).toMatchObject({ name: "vacation" });
    expect(sent()[0].message).toEqual({ v: 1, type: "error", code: "not_found" });
  });

  it("remembers browsing during a show without changing the screen; stop goes there", () => {
    hello("a", "anna")();
    play(3);
    msg("a", { type: "show", view: { kind: "vacation", tripId: "t9" } });
    expect(of("fetchView")).toEqual([]);
    expect(screen().name).toBe("slide");
    msg("a", { type: "control", action: "stop" });
    expect(of("fetchView")[0].view.tripId).toBe("t9");
    expect(lastState()).toMatchObject({ show: null });
  });
});

describe("slideshow timer", () => {
  beforeEach(() => {
    hello("a", "anna")();
    play(3);
  });

  it("counts only while the slide is loaded and playing", () => {
    wait(MIN);
    expect(screen().index).toBe(0);
    ready();
    wait(3000);
    msg("a", { type: "control", action: "pause" });
    wait(MIN);
    expect(screen().index).toBe(0);
    msg("a", { type: "control", action: "resume" });
    wait(1999);
    expect(screen().index).toBe(0);
    wait(1);
    expect(screen().index).toBe(1);
    expect(lastState()?.show).toEqual({
      kind: "photo",
      index: 1,
      count: 3,
      photoId: "ph1",
      title: "Trip 1",
      playing: true,
      ended: false,
    });
  });

  it("plays to the end screen with the phone gone, then replays", () => {
    leave("a");
    for (let i = 0; i < 3; i++) {
      ready();
      wait(5000);
      expect(sent()).toEqual([]);
    }
    expect(screen().name).toBe("end");
    dispatch({ type: "senderConnected", senderId: "a" });
    msg("a", { type: "control", action: "replay" });
    expect(screen()).toMatchObject({ name: "slide", index: 0 });
  });

  it("steps with next and previous", () => {
    msg("a", { type: "control", action: "previous" });
    expect(screen().index).toBe(0);
    msg("a", { type: "control", action: "next" });
    msg("a", { type: "control", action: "next" });
    msg("a", { type: "control", action: "next" });
    expect(screen().name).toBe("end");
    msg("a", { type: "control", action: "previous" });
    expect(screen().index).toBe(2);
  });

  it("skips a slide that cannot load, in both directions", () => {
    ready();
    wait(5000);
    fail();
    expect(screen().index).toBe(2);
    msg("a", { type: "control", action: "previous" });
    expect(screen().index).toBe(0);
  });

  it("ignores a report about a slide that has left the screen", () => {
    const token = screen().token;
    msg("a", { type: "control", action: "next" });
    dispatch({ type: "slideFailed", token });
    expect(screen().index).toBe(1);
  });

  it("ends, without looping, when every slide fails", () => {
    for (let i = 0; i < 3; i++) fail();
    expect(screen().name).toBe("end");
    expect(lastState()?.show).toMatchObject({ ended: true, playing: false });
  });
});

describe("take-over", () => {
  it("keeps a running show for the same person", () => {
    hello("a", "anna")();
    play(3);
    msg("a", { type: "control", action: "next" });
    leave("a");
    hello("a2", "anna")();
    expect(of("drop")).toEqual([]);
    expect(screen()).toMatchObject({ name: "slide", index: 1 });
    expect(lastState()?.show).toMatchObject({ index: 1 });
    expect(sent().map((s) => s.to)).toEqual(["a2"]);
  });

  it("gives another person nothing of the first one's content or state", () => {
    hello("a", "anna")();
    msg("a", { type: "show", view: { kind: "vacation", tripId: "secret" } });
    play(3);
    const stale = state.show.requestId;
    const ok = hello("b", "ben");
    expect(sent()).toEqual([]);
    ok();
    expect(of("drop")).toHaveLength(1);
    expect(screen().name).toBe("idle");
    expect(lastState()).toMatchObject({ view: null, show: null });
    expect(sent().every((s) => s.to === "b")).toBe(true);
    dispatch({ type: "slides", requestId: stale, status: 200, slides: slides(3) });
    expect(screen().name).toBe("idle");
    msg("a", { type: "status" });
    expect(sent()).toEqual([]);
    msg("a", { type: "control", action: "stop" });
    expect(sent()).toEqual([]);
  });
});

describe("closing", () => {
  beforeEach(() => {
    hello("a", "anna")();
  });

  it("closes 30 minutes after the phone left when nothing plays", () => {
    wait(60 * MIN);
    expect(of("close")).toEqual([]);
    leave("a");
    wait(30 * MIN - 1);
    expect(of("close")).toEqual([]);
    wait(1);
    expect(of("close")).toHaveLength(1);
  });

  it("closes 10 minutes after the end of a show with no phone", () => {
    play(1);
    leave("a");
    wait(20 * MIN);
    ready();
    wait(5000);
    expect(screen().name).toBe("end");
    wait(10 * MIN - 1);
    expect(of("close")).toEqual([]);
    wait(1);
    expect(of("close")).toHaveLength(1);
  });

  it("never closes a playing show, and a paused one counts as none", () => {
    play(3);
    leave("a");
    wait(60 * MIN);
    expect(of("close")).toEqual([]);
    dispatch({ type: "senderConnected", senderId: "a" });
    msg("a", { type: "control", action: "pause" });
    leave("a");
    wait(30 * MIN);
    expect(of("close")).toHaveLength(1);
  });

  it("closes a page no phone ever used", () => {
    state = core.init("tv", now);
    wait(30 * MIN);
    expect(of("close")).toHaveLength(1);
  });
});
