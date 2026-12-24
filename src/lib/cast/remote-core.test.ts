import { describe, expect, it } from "vitest";

import type { CastSenderState, CastShow, CastState, CastView, ToTv } from "./protocol";
import {
  ASK_TICKS,
  HELLO_GAP_MS,
  LOST_TICKS,
  SILENT_TICKS,
  START_LIMIT_MS,
  browserCanCast,
  createCastSession,
  isStarting,
  mayShowButton,
  nearestToMiddle,
  needsRenewal,
  pickView,
  timelineView,
} from "./remote-core";

const NOW = Date.UTC(2026, 11, 22, 12);
const HOUR = 60 * 60_000;
const inHours = (h: number) => new Date(NOW + h * HOUR).toISOString();

const connected: CastSenderState = { asked: true, available: true, connected: true, deviceName: "TV" };
const idle: CastSenderState = { ...connected, connected: false, deviceName: null };

const vacation: CastView = { kind: "vacation", tripId: "a" };
const show: CastShow = {
  kind: "photo",
  scope: { personIds: [] },
  order: "time",
  vacationShow: "selected",
  showInfo: true,
  seconds: 5,
  seed: 0,
};
const running = { kind: "photo" as const, index: 2, count: 56, photoId: "p", title: "T", playing: true, ended: false };

const tv = (patch: Partial<CastState> = {}): CastState => ({
  view: null,
  show: null,
  passExpiresAt: inHours(12),
  userAgent: "tv",
  ...patch,
});

function setup() {
  const sent: ToTv[] = [];
  let now = NOW;
  let passes = 0;
  const ended: { stopTv: boolean }[] = [];
  let offline = false;
  const session = createCastSession({
    sender: {
      send: async (m) => {
        if (offline) throw new Error("not connected");
        sent.push(m);
      },
      endSession: async (options) => void ended.push(options),
    },
    fetchPass: async () => ({ pass: `pass${++passes}`, expiresAt: inHours(12) }),
    now: () => now,
  });
  return {
    session,
    sent,
    types: () => sent.map((m) => m.type),
    ended,
    goOffline: () => (offline = true),
    hellos: () => sent.flatMap((m) => (m.type === "hello" ? [m.auto] : [])),
    takenOver: () => session.receive({ v: 1, type: "error", code: "taken_over" }),
    later: (ms: number) => (now += ms),
    state: (patch?: Partial<CastState>) => session.receive({ v: 1, type: "state", state: tv(patch) }),
    flush: () => new Promise((r) => setTimeout(r, 0)),
  };
}

async function connectedSetup() {
  const t = setup();
  t.session.setSender(connected);
  await t.flush();
  return t;
}

describe("the Cast button", () => {
  it("shows in a browser only when a device is in reach", () => {
    expect(mayShowButton("browser", idle)).toBe(true);
    expect(mayShowButton("browser", { ...idle, available: false, asked: false })).toBe(false);
  });
  it("always shows in the app, so a tap can explain a refused permission", () => {
    expect(mayShowButton("app", { ...idle, asked: false, available: false })).toBe(true);
    expect(mayShowButton("app", { ...idle, available: false })).toBe(true);
    expect(mayShowButton("app", idle)).toBe(true);
  });
  it("gives way to the bar while connected", () => {
    expect(mayShowButton("app", connected)).toBe(false);
    expect(mayShowButton("browser", connected)).toBe(false);
  });
  it("is for Chromium browsers, not for iPhone ones", () => {
    expect(browserCanCast("Mozilla/5.0 (Windows NT 10.0) Chrome/140.0 Safari/537.36")).toBe(true);
    expect(browserCanCast("Mozilla/5.0 (iPhone) CriOS/140.0 Mobile Safari/604.1")).toBe(false);
    expect(browserCanCast("Mozilla/5.0 (Windows NT 10.0; rv:140.0) Firefox/140.0")).toBe(false);
  });
});

describe("connecting", () => {
  it("sends hello, then status, and nothing else before the TV answers", async () => {
    const t = setup();
    t.session.setView(vacation);
    t.session.setSender(connected);
    await t.flush();
    expect(t.types()).toEqual(["hello", "status"]);
    expect(t.sent[0]).toEqual({ v: 1, type: "hello", pass: "pass1", auto: true });
  });

  it("shows the current page when the TV runs no show", async () => {
    const t = await connectedSetup();
    t.session.setView(vacation);
    expect(t.types()).toEqual(["hello", "status"]);
    t.state();
    expect(t.sent.at(-1)).toEqual({ v: 1, type: "show", view: vacation });
  });

  it("waits for a TV that has not accepted a pass yet", async () => {
    const t = await connectedSetup();
    t.session.setView(vacation);
    t.state({ passExpiresAt: null });
    expect(t.types()).toEqual(["hello", "status"]);
  });

  it("returns after an hour to a running show without sending show or play", async () => {
    const t = await connectedSetup();
    t.session.setView(vacation);
    t.state({ show: running });
    t.session.setSender(idle);
    t.later(HOUR);
    t.sent.length = 0;
    t.session.setSender(connected);
    await t.flush();
    t.state({ show: running, passExpiresAt: inHours(11) });
    t.session.setView({ kind: "vacation", tripId: "b" });
    expect(t.types()).toEqual(["hello", "status"]);
    expect(t.session.getSnapshot().tv?.show?.index).toBe(2);
  });

  it("leaves an ended show alone, so Replay stays", async () => {
    const t = await connectedSetup();
    t.session.setView(vacation);
    t.state({ show: { ...running, ended: true, playing: false } });
    expect(t.types()).toEqual(["hello", "status"]);
  });

  it("retries an unanswered hello, but not at once", async () => {
    const t = await connectedSetup();
    t.session.tick();
    await t.flush();
    expect(t.types()).toEqual(["hello", "status"]);
    t.later(HELLO_GAP_MS);
    t.session.tick();
    await t.flush();
    expect(t.types()).toEqual(["hello", "status", "hello", "status"]);
  });
});

describe("browsing", () => {
  it("sends each new page once", async () => {
    const t = await connectedSetup();
    t.state();
    t.session.setView(vacation);
    t.session.setView({ kind: "vacation", tripId: "a" });
    t.session.setView(null);
    expect(t.types()).toEqual(["hello", "status", "show"]);
  });

  it("follows the phone again after Stop", async () => {
    const t = await connectedSetup();
    t.state({ show: running });
    t.session.setView(vacation);
    t.session.control("stop");
    t.state();
    expect(t.types()).toEqual(["hello", "status", "control", "show"]);
  });
});

describe("play", () => {
  it("waits for the TV to hold the pass and then replaces the page", async () => {
    const t = await connectedSetup();
    t.session.setView(vacation);
    t.session.play(show);
    expect(t.types()).toEqual(["hello", "status"]);
    t.state();
    expect(t.types()).toEqual(["hello", "status", "play"]);
    expect(t.session.getSnapshot().starting).toBe(true);
    t.state(); // still loading: browsing must not cut in
    t.session.setView({ kind: "vacation", tripId: "b" });
    expect(t.types()).toEqual(["hello", "status", "play"]);
    t.state({ show: running });
    expect(t.session.getSnapshot().starting).toBe(false);
  });

  it("stops waiting when the TV reports a failure", async () => {
    const t = await connectedSetup();
    t.state();
    t.session.play(show);
    t.session.receive({ v: 1, type: "error", code: "load_failed" });
    expect(t.session.getSnapshot()).toMatchObject({ starting: false, problem: "load_failed" });
  });
});

describe("the pass", () => {
  it("is renewed under 6 hours", () => {
    expect(needsRenewal(inHours(6), NOW)).toBe(false);
    expect(needsRenewal(inHours(5.9), NOW)).toBe(true);
    expect(needsRenewal(null, NOW)).toBe(false);
  });

  it("is sent again when the TV's is old or refused, without a loop", async () => {
    const t = await connectedSetup();
    t.later(HELLO_GAP_MS);
    t.state({ passExpiresAt: inHours(1), show: running });
    t.state({ passExpiresAt: inHours(1), show: running });
    await t.flush();
    expect(t.types().filter((x) => x === "hello")).toHaveLength(2);
    t.later(HELLO_GAP_MS);
    t.session.receive({ v: 1, type: "error", code: "pass_invalid" });
    await t.flush();
    expect(t.types().filter((x) => x === "hello")).toHaveLength(3);
  });

  it("is not sent when the phone disconnected while it was fetched", async () => {
    const t = setup();
    t.session.setSender(connected);
    t.session.setSender(idle);
    await t.flush();
    expect(t.sent).toEqual([]);
  });
});

describe("starting a slideshow", () => {
  it("is over when the message could not be sent", async () => {
    const t = await connectedSetup();
    t.state();
    t.goOffline();
    t.session.play(show);
    await t.flush();
    expect(t.session.getSnapshot()).toMatchObject({ starting: false, problem: "send" });
  });

  it("is over after 25 seconds without an answer, and does not start later", async () => {
    const t = await connectedSetup();
    t.session.play(show);
    t.later(START_LIMIT_MS - 1);
    t.session.tick();
    expect(t.session.getSnapshot().starting).toBe(true);
    t.later(1);
    t.session.tick();
    expect(START_LIMIT_MS).toBe(25_000);
    expect(t.session.getSnapshot()).toMatchObject({ starting: false, problem: "send" });
    t.state();
    expect(t.types()).not.toContain("play");
  });

  it("counts a list that is still loading on the TV as starting", async () => {
    const t = await connectedSetup();
    t.state({ show: { ...running, count: 0 } });
    expect(isStarting(t.session.getSnapshot())).toBe(true);
    t.state({ show: running });
    expect(isStarting(t.session.getSnapshot())).toBe(false);
  });
});

describe("who may take over", () => {
  it("only a phone that just picked the TV says so, until the TV has accepted it", async () => {
    const t = setup();
    t.session.setPicking(true);
    t.session.setSender(connected);
    await t.flush();
    t.later(HELLO_GAP_MS);
    t.session.tick();
    await t.flush();
    expect(t.hellos()).toEqual([false, false]);
    t.later(HELLO_GAP_MS);
    t.state({ passExpiresAt: inHours(1) });
    await t.flush();
    expect(t.hellos()).toEqual([false, false, true]);
    // The phone was locked and comes back by itself.
    t.session.setSender(idle);
    t.session.setSender(connected);
    await t.flush();
    expect(t.hellos().at(-1)).toBe(true);
  });

  it("a cancelled picker leaves nothing behind", async () => {
    const t = setup();
    t.session.setPicking(true);
    t.session.setPicking(false);
    t.session.setSender(connected);
    await t.flush();
    expect(t.hellos()).toEqual([true]);
  });

  it("goes quiet once taken over", async () => {
    const t = await connectedSetup();
    t.state({ show: running });
    t.takenOver();
    expect(t.session.getSnapshot()).toMatchObject({ takenOver: true, tv: null, starting: false });
    t.sent.length = 0;
    t.later(HELLO_GAP_MS);
    t.session.tick();
    t.session.refresh();
    t.session.setView(vacation);
    t.session.play(show);
    await t.flush();
    expect(t.sent).toEqual([]);
    expect(t.session.getSnapshot()).toMatchObject({ starting: false, problem: "taken_over" });
  });

  it("does not send a renewal that was on its way when it was taken over", async () => {
    const t = await connectedSetup();
    t.later(HELLO_GAP_MS);
    t.state({ passExpiresAt: inHours(1) });
    t.takenOver();
    await t.flush();
    expect(t.hellos()).toEqual([true]);
  });

  it("takes the TV back at once when asked to", async () => {
    const t = await connectedSetup();
    t.takenOver();
    t.session.takeOver();
    await t.flush();
    expect(t.hellos()).toEqual([true, false]);
    t.state();
    expect(t.session.getSnapshot()).toMatchObject({ takenOver: false });
  });

  it("asks with a hello, not a status, while the TV has not accepted it", async () => {
    const t = await connectedSetup();
    t.sent.length = 0;
    t.session.refresh();
    await t.flush();
    expect(t.sent).toEqual([]);
    t.later(HELLO_GAP_MS);
    t.session.refresh();
    await t.flush();
    expect(t.types()).toEqual(["hello", "status"]);
  });
});

describe("stop casting", () => {
  it("stops the TV page this phone is using", async () => {
    const t = await connectedSetup();
    t.state();
    await t.session.stop();
    expect(t.ended).toEqual([{ stopTv: true }]);
  });

  it("only leaves while someone else uses the TV, or may do", async () => {
    const t = await connectedSetup();
    await t.session.stop();
    t.state();
    t.takenOver();
    await t.session.stop();
    expect(t.ended).toEqual([{ stopTv: false }, { stopTv: false }]);
  });
});

describe("a TV that leaves", () => {
  const problem = (t: ReturnType<typeof setup>) => t.session.getSnapshot().problem;
  const ticks = (t: ReturnType<typeof setup>, n: number) => {
    for (let i = 0; i < n; i++) t.session.tick();
  };

  it("is reported when the connection ended by itself", async () => {
    const t = await connectedSetup();
    t.state({ show: running, awake: true });
    t.later(10 * 60_000);
    t.session.setSender(idle);
    ticks(t, LOST_TICKS - 1);
    expect(problem(t)).toBeNull();
    ticks(t, 1);
    expect(problem(t)).toBe("lost");
    expect(t.session.getSnapshot().detail).toBe("TV disconnected after 10 min, keep-awake on.");
  });

  it("is not reported for a phone that was locked and reconnects", async () => {
    const t = await connectedSetup();
    t.state({ show: running });
    t.session.setSender(idle);
    t.later(HOUR);
    ticks(t, 1);
    t.session.setSender(connected);
    await t.flush();
    t.state({ show: running });
    ticks(t, LOST_TICKS);
    expect(problem(t)).toBeNull();
  });

  it("is not reported when ticks ran before the phone froze, or while it was hidden", async () => {
    const t = await connectedSetup();
    t.state({ show: running });
    t.session.setSender(idle);
    ticks(t, LOST_TICKS - 1);
    t.session.refresh();
    ticks(t, 1);
    expect(problem(t)).toBeNull();
    for (let i = 0; i < LOST_TICKS; i++) t.session.tick(false);
    expect(problem(t)).toBeNull();
    ticks(t, LOST_TICKS - 1);
    expect(problem(t)).toBe("lost");
  });

  it("is asked again on every tick before the alarm, and stays away when a show is started", async () => {
    const t = await connectedSetup();
    t.state({ show: running });
    t.sent.length = 0;
    t.session.refresh();
    ticks(t, SILENT_TICKS - ASK_TICKS - 1);
    expect(t.types()).toEqual(["status", "status", "status"]);
    ticks(t, 1);
    expect(problem(t)).toBe("away");
    t.session.play(show);
    expect(problem(t)).toBe("away");
  });

  it("is reported when the reconnect does not last", async () => {
    const t = await connectedSetup();
    t.state({ show: running });
    t.session.setSender(idle);
    t.session.setSender(connected);
    t.session.setSender(idle);
    ticks(t, LOST_TICKS);
    expect(problem(t)).toBe("lost");
  });

  it("is not reported after Stop casting, nor for a TV that never answered", async () => {
    const t = await connectedSetup();
    t.state({ show: running });
    await t.session.stop();
    t.session.setSender(idle);
    ticks(t, LOST_TICKS);
    expect(problem(t)).toBeNull();
    t.session.setSender(connected);
    t.session.setSender(idle);
    ticks(t, LOST_TICKS);
    expect(problem(t)).toBeNull();
  });

  it("is reported while connected when the TV shows something else, until it is back", async () => {
    const t = await connectedSetup();
    t.state({ show: running, hidden: true, awake: false });
    expect(problem(t)).toBe("away");
    expect(t.session.getSnapshot().detail).toBe("TV hidden after 0 min, keep-awake off.");
    t.state({ show: running, hidden: false });
    expect(t.session.getSnapshot()).toMatchObject({ problem: null, detail: null });
  });

  it("is asked when it goes quiet, and reported when it does not answer", async () => {
    const t = await connectedSetup();
    t.state({ show: running });
    t.sent.length = 0;
    ticks(t, ASK_TICKS - 1);
    expect(t.types()).toEqual([]);
    ticks(t, 1);
    expect(t.types()).toEqual(["status"]);
    t.state({ show: running });
    ticks(t, SILENT_TICKS - 1);
    expect(problem(t)).toBeNull();
    ticks(t, 1);
    expect(problem(t)).toBe("away");
    t.state({ show: running });
    expect(problem(t)).toBeNull();
  });

  it("is found out soon after the phone is unlocked, and a failed question is no problem", async () => {
    const t = await connectedSetup();
    t.state({ show: running });
    t.goOffline();
    t.session.refresh();
    await t.flush();
    expect(problem(t)).toBeNull();
    ticks(t, SILENT_TICKS - ASK_TICKS);
    expect(problem(t)).toBe("away");
  });
});

describe("what the phone shows", () => {
  const photo: CastView = { kind: "photo", photoId: "p", showInfo: true };
  it("prefers an opened photo, else the newest page", () => {
    expect(pickView([{ id: "c", view: photo }, { id: "p", view: vacation }])).toEqual(photo);
    expect(pickView([{ id: "p", view: vacation }])).toEqual(vacation);
    expect(pickView([])).toBeNull();
  });
  it("picks the card nearest the middle", () => {
    const cards = [
      { id: "a", top: -300, bottom: 100 },
      { id: "b", top: 150, bottom: 550 },
      { id: "c", top: 600, bottom: 1000 },
    ];
    expect(nearestToMiddle(cards, 400)).toBe("b");
    expect(nearestToMiddle([], 400)).toBeNull();
  });
  it("names the neighbours in the filtered list", () => {
    expect(timelineView(["a", "b"], "a")).toEqual({ kind: "timeline", tripId: "a", prevId: null, nextId: "b" });
    expect(timelineView(["a", "b"], "z")).toBeNull();
  });
});
