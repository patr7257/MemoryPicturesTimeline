import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { CAST_NAMESPACE } from "./protocol";

// public/cast/main.js against a fake TV: just enough of a page, the Cast SDK
// and the network to see what reaches the screen.

class El {
  className = "";
  textContent = "";
  style: Record<string, string> = {};
  children: El[] = [];
  parentNode: El | null = null;
  offsetWidth = 0;
  onload?: () => void;
  onerror?: () => void;
  constructor(readonly tag: string) {}
  get firstChild() {
    return this.children[0] ?? null;
  }
  appendChild(child: El) {
    this.children.push(child);
    child.parentNode = this;
  }
  removeChild(child: El) {
    this.children.splice(this.children.indexOf(child), 1);
    child.parentNode = null;
  }
  set src(url: string) {
    queueMicrotask(() => (url.includes("broken") ? this.onerror?.() : this.onload?.()));
  }
}

type Reply = { status: number; body?: unknown };
let stage: El;
let answer: (path: string) => Reply;
let imagePaths: string[];
let say: (body: object) => void;
let system: Record<string, (event: object) => void>;
let sendCustomMessage: ReturnType<typeof vi.fn>;
// The Cast SDK's media player, which plays the video that keeps the TV awake.
let player: {
  state: string;
  load: ReturnType<typeof vi.fn>;
  play: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
  getPlayerState: () => string;
};

const visible = () => stage.children.filter((l) => / on$/.test(l.className));
const texts = (el: El): string[] => [el.textContent, ...el.children.flatMap(texts)].filter(Boolean);
const onScreen = () => visible().flatMap(texts).join("|");
const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);

const photo = (id: string) => ({
  key: id,
  kind: "photo",
  photo: { id, tripTitle: "Trip " + id, line: null, caption: null, comments: [] },
});
const show = {
  kind: "photo",
  scope: { personIds: [] },
  order: "time",
  vacationShow: "selected",
  showInfo: true,
  seconds: 5,
  seed: 1,
};

beforeEach(async () => {
  vi.useFakeTimers({ now: Date.UTC(2026, 0, 1, 12) });
  vi.resetModules();
  stage = new El("div");
  imagePaths = [];
  const reads: Record<string, Reply> = {
    "/api/cast/me": { status: 200, body: { viewerKey: "anna", expiresAt: "2026-01-02T00:00:00.000Z" } },
    "/api/cast/slideshow": { status: 200, body: { slides: ["p0", "p1", "p2"].map(photo) } },
  };
  answer = () => ({ status: 200 });
  system = {};
  sendCustomMessage = vi.fn();
  player = {
    state: "IDLE",
    load: vi.fn(async () => void (player.state = "PLAYING")),
    play: vi.fn(() => void (player.state = "PLAYING")),
    stop: vi.fn(() => void (player.state = "IDLE")),
    getPlayerState: () => player.state,
  };
  const context = {
    sendCustomMessage,
    getPlayerManager: () => player,
    addCustomMessageListener: (ns: string, listener: (event: object) => void) => {
      expect(ns).toBe(CAST_NAMESPACE);
      say = (body) => listener({ senderId: "a", data: { v: 1, ...body } });
    },
    addEventListener: (type: string, listener: (event: object) => void) => void (system[type] = listener),
    start: vi.fn(),
    stop: vi.fn(),
  };
  const page = {
    cast: {
      framework: {
        CastReceiverContext: { getInstance: () => context },
        CastReceiverOptions: class {},
        system: {
          EventType: { VISIBILITY_CHANGED: "visibilitychanged" },
          MessageType: { JSON: "JSON" },
        },
        messages: {
          Command: { STREAM_VOLUME: 4 },
          PlayerState: { IDLE: "IDLE", PLAYING: "PLAYING", PAUSED: "PAUSED", BUFFERING: "BUFFERING" },
          StreamType: { BUFFERED: "BUFFERED" },
          LoadRequestData: class {},
          MediaInformation: class {},
          GenericMediaMetadata: class {},
        },
      },
    },
  };
  vi.stubGlobal("window", page);
  vi.stubGlobal("document", { getElementById: () => stage, createElement: (tag: string) => new El(tag) });
  vi.stubGlobal("navigator", { userAgent: "tv" });
  vi.stubGlobal("location", { origin: "https://tv.example" });
  vi.spyOn(URL, "createObjectURL").mockImplementation((body) => "blob:" + String(body));
  vi.spyOn(URL, "revokeObjectURL").mockReturnValue(undefined);
  vi.stubGlobal("fetch", async (url: string) => {
    const path = url.split("?")[0];
    const isImage = path.startsWith("/api/cast/img/");
    if (isImage) imagePaths.push(path);
    const reply = reads[path] ?? answer(path);
    if (reply.status === 0) throw new Error("offline");
    return {
      ok: reply.status === 200,
      status: reply.status,
      json: async () => reply.body,
      blob: async () => reply.body ?? "image",
    };
  });
  await import("../../../public/cast/core.js" as string);
  await import("../../../public/cast/main.js" as string);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function start() {
  say({ type: "hello", pass: "p", auto: false });
  await pass(0);
  say({ type: "play", show });
  await pass(1000);
}

it("keeps the photo up through a network drop and goes on after it", async () => {
  await start();
  expect(onScreen()).toBe("Trip p0");
  answer = () => ({ status: 0 });
  // The next photo was loaded ahead; the one after it is caught by the drop.
  await pass(60_000);
  expect(onScreen()).toBe("Trip p1");
  await pass(10 * 60_000);
  expect(onScreen()).toBe("Trip p1");
  answer = () => ({ status: 200 });
  await pass(31_000);
  expect(onScreen()).not.toBe("Trip p1");
});

it.each([
  ["a 404", { status: 404 }],
  ["an image that cannot be decoded", { status: 200, body: "broken" }],
])("skips a photo on %s", async (_name, reply) => {
  answer = (path) => (path.includes("/p1/") ? reply : { status: 200 });
  await start();
  await pass(5_500);
  expect(onScreen()).toBe("Trip p2");
});

it("does not skip on a server error", async () => {
  answer = (path) => (path.includes("/p1/") ? { status: 503 } : { status: 200 });
  await start();
  await pass(60_000);
  expect(onScreen()).toBe("Trip p0");
});

it("ends when every photo is gone, and asks no more", async () => {
  answer = () => ({ status: 404 });
  await start();
  await pass(2_000);
  expect(onScreen()).toBe("The end");
  const asked = imagePaths.length;
  await pass(60_000);
  expect(imagePaths).toHaveLength(asked);
});

it("never turns a whole screen into text while it ticks", async () => {
  await start();
  const stringify = vi.spyOn(JSON, "stringify");
  await pass(2_000);
  const screens = stringify.mock.calls.filter(([value]) => value && typeof value === "object" && "name" in value);
  stringify.mockRestore();
  expect(screens).toEqual([]);
  // On a page showing a view, too: that is where the screen used to be the key.
  answer = (path) =>
    path === "/api/cast/trips/t1"
      ? { status: 200, body: { trip: { id: "t1", title: "Rome", dates: "", place: null, people: [] }, photos: [] } }
      : { status: 200 };
  say({ type: "control", action: "stop" });
  say({ type: "show", view: { kind: "vacation", tripId: "t1" } });
  await pass(2_000);
  expect(onScreen()).toBe("Rome");
  const again = vi.spyOn(JSON, "stringify");
  await pass(2_000);
  const keyed = again.mock.calls.filter(([value]) => value && typeof value === "object" && "name" in value);
  again.mockRestore();
  expect(keyed).toEqual([]);
});

it("plays the silent video only while photos are up, and not again on every tick", async () => {
  await pass(60_000);
  expect(player.load).not.toHaveBeenCalled();
  await start();
  await pass(10_000);
  expect(player.load).toHaveBeenCalledTimes(1);
  expect(player.load.mock.calls[0][0]).toMatchObject({
    autoplay: true,
    media: { contentId: "https://tv.example/cast/awake.mp4", contentType: "video/mp4" },
  });
  // Three photos of 5 seconds, then "The end".
  await pass(20_000);
  expect(onScreen()).toBe("The end");
  expect(player.stop).toHaveBeenCalledTimes(1);
  await pass(60_000);
  expect(player.load).toHaveBeenCalledTimes(1);
});

it("starts the video again when something paused or stopped it", async () => {
  await start();
  // A paused show keeps its photo up, and the TV awake.
  say({ type: "control", action: "pause" });
  player.state = "PAUSED";
  await pass(16_000);
  expect(player.play).toHaveBeenCalledTimes(1);
  player.state = "IDLE";
  await pass(16_000);
  expect(player.load).toHaveBeenCalledTimes(2);
});

it("goes on with the photos when the video cannot play", async () => {
  player.load.mockRejectedValue(new Error("no decoder"));
  await start();
  await pass(5_000);
  expect(onScreen()).toBe("Trip p1");
  player.getPlayerState = () => {
    throw new Error("broken");
  };
  await pass(5_000);
  expect(onScreen()).toBe("Trip p2");
});

it("tells the phone when the TV shows something else", async () => {
  await start();
  system.visibilitychanged({ isVisible: false });
  expect(sendCustomMessage.mock.calls.at(-1)?.[2]).toMatchObject({ type: "state", state: { hidden: true } });
});

it("leaves the video alone while the TV is on another input", async () => {
  await start();
  say({ type: "control", action: "pause" });
  // The SDK pauses the video by itself then.
  player.state = "PAUSED";
  system.visibilitychanged({ isVisible: false });
  await pass(60_000);
  player.state = "IDLE";
  await pass(60_000);
  expect(player.play).not.toHaveBeenCalled();
  expect(player.load).toHaveBeenCalledTimes(1);
  // What a phone hears that comes back later: it was on when the TV left.
  say({ type: "status" });
  expect(sendCustomMessage.mock.calls.at(-1)?.[2]).toMatchObject({ state: { hidden: true, awake: true } });
  system.visibilitychanged({ isVisible: true });
  await pass(1_000);
  expect(player.load).toHaveBeenCalledTimes(2);
});

it("loads the video again when it hangs", async () => {
  await start();
  say({ type: "control", action: "pause" });
  player.state = "BUFFERING";
  await pass(29_000);
  expect(player.load).toHaveBeenCalledTimes(1);
  await pass(3_000);
  expect(player.load).toHaveBeenCalledTimes(2);
});
