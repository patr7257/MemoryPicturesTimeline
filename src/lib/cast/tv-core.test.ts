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
function hello(senderId: string, viewerKey: string, pass = "p-" + viewerKey, auto = false) {
  dispatch({ type: "senderConnected", senderId });
  msg(senderId, { type: "hello", pass, auto });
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
const fail = () => dispatch({ type: "slideFailed", token: screen().token, missing: true });
const drop = () => dispatch({ type: "slideFailed", token: screen().token, missing: false });
const takenOver = (to: string) => ({ to, message: { v: 1, type: "error", code: "taken_over" } });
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
    msg("x", { type: "hello", pass: "forged", auto: false });
    dispatch({ type: "me", requestId: of("checkPass")[0].requestId, status: 401 });
    expect(sent()).toEqual([{ to: "x", message: { v: 1, type: "error", code: "pass_invalid" } }]);
    expect(screen().name).toBe("slide");
  });

  it("treats a 401 on a read as the pass being over, and resumes on a new one", () => {
    hello("a", "anna")();
    play(3);
    dispatch({ type: "unauthorized", pass: state.pass });
    expect(screen()).toMatchObject({ name: "message", text: "Open Vacation Timeline on your phone to continue" });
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

  it("obeys the active phone at once while its renewed pass is checked", () => {
    hello("a", "anna")();
    play(3);
    const ok = hello("a", "anna", "new", true);
    msg("a", { type: "control", action: "next" });
    expect(screen().index).toBe(1);
    msg("a", { type: "status" });
    expect(lastState()?.show).toMatchObject({ index: 1 });
    ok();
    expect(state.pass).toBe("new");
    expect(screen().index).toBe(1);
  });

  it("keeps a valid pass, quietly, when the renewal could not be checked", () => {
    hello("a", "anna", "old")();
    play(3);
    hello("a", "anna", "new", true);
    dispatch({ type: "me", requestId: of("checkPass")[0]?.requestId ?? state.requests, status: 0 });
    expect(sent()).toEqual([]);
    expect(state.pass).toBe("old");
    expect(screen().name).toBe("slide");
  });

  it("reads nothing without a pass when the show is stopped after it ran out", () => {
    hello("a", "anna")();
    msg("a", { type: "show", view: { kind: "vacation", tripId: "t1" } });
    play(3);
    dispatch({ type: "unauthorized", pass: state.pass });
    msg("a", { type: "control", action: "stop" });
    expect(of("fetchView")).toEqual([]);
    hello("a", "anna", "new")();
    expect(of("fetchView")).toHaveLength(1);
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

  it("retries a view that failed to load, says so once, and stops for a new one", () => {
    hello("a", "anna")();
    msg("a", { type: "show", view: { kind: "vacation", tripId: "t1" } });
    dispatch({ type: "view", requestId: of("fetchView")[0].requestId, status: 0 });
    expect(sent()[0].message).toEqual({ v: 1, type: "error", code: "load_failed" });
    wait(999);
    expect(of("fetchView")).toEqual([]);
    wait(1);
    const again = of("fetchView")[0];
    expect(again.view.tripId).toBe("t1");
    dispatch({ type: "view", requestId: again.requestId, status: 503 });
    expect(sent()).toEqual([]);
    wait(1999);
    expect(of("fetchView")).toEqual([]);
    wait(1);
    dispatch({ type: "view", requestId: of("fetchView")[0].requestId, status: 200, data: { n: 1 } });
    expect(screen()).toMatchObject({ name: "vacation", data: { n: 1 } });
    wait(MIN);
    expect(of("fetchView")).toEqual([]);
  });

  it("builds a view again when its images did not come through", () => {
    hello("a", "anna")();
    msg("a", { type: "show", view: { kind: "vacation", tripId: "t1" } });
    dispatch({ type: "view", requestId: of("fetchView")[0].requestId, status: 200, data: {} });
    const token = screen().token;
    drop();
    expect(screen().token).toBe(token);
    wait(1000);
    expect(screen().token).not.toBe(token);
    ready();
    const shown = screen().token;
    wait(MIN);
    expect(screen().token).toBe(shown);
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

  it("waits out a network drop on the same slide, 1 s doubling to 30 s", () => {
    ready();
    wait(5000);
    const gaps: number[] = [];
    for (let i = 0; i < 8; i++) {
      const token = screen().token;
      drop();
      let gap = 0;
      while (screen().token === token && gap < MIN) {
        wait(250);
        gap += 250;
      }
      gaps.push(gap / 1000);
      expect(screen()).toMatchObject({ name: "slide", index: 1 });
    }
    expect(gaps).toEqual([1, 2, 4, 8, 16, 30, 30, 30]);
    ready();
    wait(5000);
    expect(screen().index).toBe(2);
    // The next drop starts from the short wait again.
    const token = screen().token;
    drop();
    wait(1000);
    expect(screen().token).not.toBe(token);
  });

  it("keeps trying until the pass runs out, also with the phone gone", () => {
    leave("a");
    for (let i = 0; i < 60; i++) {
      drop();
      wait(10 * MIN);
      expect(of("close")).toEqual([]);
      expect(screen()).toMatchObject({ name: "slide", index: 0 });
    }
    wait(2 * 60 * MIN);
    expect(screen().name).toBe("message");
  });

  it("ends, without looping, when every slide is gone", () => {
    for (let i = 0; i < 3; i++) fail();
    expect(screen().name).toBe("end");
    expect(lastState()?.show).toMatchObject({ ended: true, playing: false });
  });
});

describe("the slideshow list", () => {
  beforeEach(() => {
    hello("a", "anna")();
    msg("a", { type: "play", show });
  });

  it("lets the server's seconds and notes win over the phone's", () => {
    const { requestId } = of("fetchSlides")[0];
    dispatch({ type: "slides", requestId, status: 200, slides: slides(2), settings: { showInfo: false, seconds: 7 } });
    expect(screen().showInfo).toBe(false);
    ready();
    wait(6_000);
    expect(screen().index).toBe(0);
    wait(1_500);
    expect(screen().index).toBe(1);
  });

  it("is asked for again after a network failure", () => {
    dispatch({ type: "slides", requestId: of("fetchSlides")[0].requestId, status: 0 });
    expect(sent()).toContainEqual({ to: "a", message: { v: 1, type: "error", code: "load_failed" } });
    expect(screen().name).toBe("loading");
    wait(1000);
    const again = of("fetchSlides")[0];
    expect(again.show).toEqual(show);
    dispatch({ type: "slides", requestId: again.requestId, status: 200, slides: slides(2) });
    expect(screen()).toMatchObject({ name: "slide", index: 0 });
    wait(MIN);
    expect(of("fetchSlides")).toEqual([]);
  });

  it("survives the pass running out while it loads", () => {
    const { requestId } = of("fetchSlides")[0];
    dispatch({ type: "unauthorized", pass: state.pass });
    dispatch({ type: "slides", requestId, status: 401 });
    hello("a", "anna", "new", true)();
    expect(of("fetchSlides")).toHaveLength(1);
  });

  it("is given up when it is gone or empty", () => {
    dispatch({ type: "slides", requestId: of("fetchSlides")[0].requestId, status: 404 });
    expect(sent()[0].message).toEqual({ v: 1, type: "error", code: "not_found" });
    expect(state.show).toBeNull();
  });
});

describe("take-over", () => {
  it("refuses another person's automatic hello while the first phone is connected", () => {
    hello("a", "anna")();
    msg("a", { type: "show", view: { kind: "vacation", tripId: "t1" } });
    const before = state;
    const ok = hello("b", "ben", "p", true);
    msg("b", { type: "show", view: { kind: "vacation", tripId: "t2" } });
    ok();
    expect(effects).toEqual([{ type: "send", senderId: "b", message: takenOver("b").message }]);
    expect(state).toMatchObject({ active: "a", pass: before.pass, view: before.view });
  });

  it("refuses it during a show whose phone is gone, and accepts it once nothing is on", () => {
    hello("a", "anna")();
    play(3);
    leave("a");
    hello("b", "ben", "p", true)();
    expect(sent()).toEqual([takenOver("b")]);
    expect(screen().name).toBe("slide");
    state = { ...state, show: null };
    hello("b", "ben", "p", true)();
    expect(state.active).toBe("b");
    expect(of("drop")).toHaveLength(1);
  });

  it("always accepts the same person, and tells the phone that was replaced", () => {
    hello("a", "anna")();
    play(3);
    hello("a2", "anna", "p", true)();
    expect(state.active).toBe("a2");
    expect(screen().name).toBe("slide");
    expect(sent()).toContainEqual(takenOver("a"));
  });

  it("checks two phones at once without losing either", () => {
    const anna = hello("a", "anna");
    const ben = hello("b", "ben");
    anna();
    expect(state.active).toBe("a");
    ben();
    expect(state.active).toBe("b");
    expect(sent()).toContainEqual(takenOver("a"));
  });

  it("asks a phone it does not know for a pass when nobody is using the TV", () => {
    msg("a", { type: "status" });
    expect(sent()).toEqual([{ to: "a", message: { v: 1, type: "error", code: "pass_invalid" } }]);
  });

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
    expect(sent().filter((s) => s.to !== "b")).toEqual([takenOver("a")]);
    dispatch({ type: "slides", requestId: stale, status: 200, slides: slides(3) });
    expect(screen().name).toBe("idle");
    msg("a", { type: "status" });
    expect(sent()).toEqual([takenOver("a")]);
    msg("a", { type: "control", action: "stop" });
    expect(sent()).toEqual([takenOver("a")]);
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

  it("keeps the message up when the pass runs out mid-show, and closes 30 minutes later", () => {
    play(3);
    leave("a");
    wait(12 * 60 * MIN);
    expect(screen().name).toBe("message");
    expect(of("close")).toEqual([]);
    wait(30 * MIN - 1);
    expect(of("close")).toEqual([]);
    wait(1);
    expect(of("close")).toHaveLength(1);
  });

  it("closes a page no phone ever used", () => {
    state = core.init("tv", now);
    wait(30 * MIN);
    expect(of("close")).toHaveLength(1);
  });
});

describe("keeping the TV awake", () => {
  const awake = () => core.awake(state);

  it("holds while photos are up or on their way, and not on the name", () => {
    expect(awake()).toBe(false);
    hello("a", "anna")();
    expect(awake()).toBe(false);
    msg("a", { type: "show", view: { kind: "vacation", tripId: "t1" } });
    dispatch({ type: "view", requestId: of("fetchView")[0].requestId, status: 200, data: {} });
    expect(awake()).toBe(true);
    play(1);
    expect(awake()).toBe(true);
    leave("a");
    wait(60 * MIN);
    expect(awake()).toBe(true);
  });

  it("ends with the show, with the pass and when the page closes", () => {
    hello("a", "anna")();
    play(1);
    ready();
    wait(5000);
    expect(screen().name).toBe("end");
    expect(awake()).toBe(false);
    msg("a", { type: "control", action: "replay" });
    expect(awake()).toBe(true);
    msg("a", { type: "control", action: "pause" });
    leave("a");
    expect(awake()).toBe(true);
    wait(30 * MIN);
    expect(of("close")).toHaveLength(1);
    expect(awake()).toBe(false);
  });

  it("lasts 30 minutes after the last command for a still picture, however long a show runs", () => {
    hello("a", "anna")();
    msg("a", { type: "show", view: { kind: "vacation", tripId: "t1" } });
    dispatch({ type: "view", requestId: of("fetchView")[0].requestId, status: 200, data: {} });
    wait(29 * MIN);
    // Only asking is no command.
    msg("a", { type: "status" });
    expect(awake()).toBe(true);
    wait(MIN);
    expect(awake()).toBe(false);
    play(3);
    wait(3 * 60 * MIN);
    expect(awake()).toBe(true);
    msg("a", { type: "control", action: "pause" });
    wait(29 * MIN);
    expect(awake()).toBe(true);
    wait(MIN);
    expect(awake()).toBe(false);
    msg("a", { type: "control", action: "resume" });
    expect(awake()).toBe(true);
  });

  it("stops at the text that asks for the phone", () => {
    hello("a", "anna")();
    play(3);
    wait(12 * 60 * MIN);
    expect(screen().name).toBe("message");
    expect(awake()).toBe(false);
  });

  it("tells the phone when the TV shows something else, and whether the video plays", () => {
    hello("a", "anna")();
    dispatch({ type: "awake", on: true });
    expect(lastState()).toMatchObject({ hidden: false, awake: true });
    dispatch({ type: "visibility", visible: false });
    expect(lastState()).toMatchObject({ hidden: true, awake: true });
    dispatch({ type: "visibility", visible: true });
    expect(lastState()).toMatchObject({ hidden: false });
  });
});
