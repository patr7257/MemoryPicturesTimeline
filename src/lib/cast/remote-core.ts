// The sender's decisions: may the Cast button show, what goes to the TV and
// when. No React and no browser APIs, so it is tested in remote-core.test.ts.

import {
  CAST_PROTOCOL_VERSION,
  type CastControl,
  type CastPassResponse,
  type CastSenderState,
  type CastShow,
  type CastState,
  type CastView,
  type FromTv,
  type ToTv,
} from "./protocol";
import { NOT_CASTING, type CastPlatform, type CastSender } from "./sender";

// Casting from a browser needs Chromium. Chrome on an iPhone says "CriOS".
export function browserCanCast(userAgent: string): boolean {
  return /Chrome\/|Chromium\//.test(userAgent) && !/iPhone|iPad|iPod/.test(userAgent);
}

export function mayShowButton(platform: CastPlatform, state: CastSenderState): boolean {
  if (state.connected) return false; // the bar takes over
  // In the app it always shows: a refused local network permission looks the
  // same as no TV, and the tap is what explains it.
  return platform === "app" || state.available;
}

export const RENEW_UNDER_MS = 6 * 60 * 60_000;
// Never two passes closer than this, whatever the TV or the clock says.
export const HELLO_GAP_MS = 10_000;

export function needsRenewal(passExpiresAt: string | null, now: number): boolean {
  if (!passExpiresAt) return false;
  const expires = Date.parse(passExpiresAt);
  return Number.isFinite(expires) && expires - now < RENEW_UNDER_MS;
}

export type ViewEntry = { id: string; view: CastView };

// An opened photo lies over the page that opened it; otherwise the newest wins.
export function pickView(entries: readonly ViewEntry[]): CastView | null {
  const photo = entries.findLast((e) => e.view.kind === "photo");
  return (photo ?? entries.at(-1))?.view ?? null;
}

// The id of the card whose middle is nearest the middle of the screen.
export function nearestToMiddle(
  cards: readonly { id: string; top: number; bottom: number }[],
  middle: number,
): string | null {
  let best: string | null = null;
  let distance = Infinity;
  for (const card of cards) {
    const d = Math.abs((card.top + card.bottom) / 2 - middle);
    if (d < distance) {
      best = card.id;
      distance = d;
    }
  }
  return best;
}

export function timelineView(ids: readonly string[], tripId: string | null): CastView | null {
  const i = tripId === null ? -1 : ids.indexOf(tripId);
  if (i < 0) return null;
  return { kind: "timeline", tripId: ids[i], prevId: ids[i - 1] ?? null, nextId: ids[i + 1] ?? null };
}

export type CastSnapshot = {
  sender: CastSenderState;
  // The last state the TV reported on this connection.
  tv: CastState | null;
  // A slideshow was asked for and the TV has not reported it yet.
  starting: boolean;
  problem: "pass" | "not_found" | "load_failed" | "send" | null;
};

export function createCastSession(deps: {
  sender: Pick<CastSender, "send" | "endSession">;
  fetchPass: () => Promise<CastPassResponse>;
  now: () => number;
}) {
  let snapshot: CastSnapshot = { sender: NOT_CASTING, tv: null, starting: false, problem: null };
  const listeners = new Set<() => void>();
  let view: CastView | null = null;
  let sentView: string | null = null;
  // True once the TV has reported that it holds a pass: only then is it known
  // whether a slideshow is running.
  let synced = false;
  let pendingPlay: CastShow | null = null;
  let helloAt = -Infinity;
  // Bumped on every connect and disconnect, to drop late answers.
  let connection = 0;

  function set(patch: Partial<CastSnapshot>) {
    snapshot = { ...snapshot, ...patch };
    for (const listener of listeners) listener();
  }

  type Body = ToTv extends infer M ? (M extends ToTv ? Omit<M, "v"> : never) : never;
  async function send(body: Body) {
    if (!snapshot.sender.connected) return;
    try {
      await deps.sender.send({ v: CAST_PROTOCOL_VERSION, ...body } as ToTv);
    } catch {
      set({ problem: "send" });
    }
  }

  async function hello() {
    if (!snapshot.sender.connected || deps.now() - helloAt < HELLO_GAP_MS) return;
    helloAt = deps.now();
    const mine = connection;
    let pass: string;
    try {
      ({ pass } = await deps.fetchPass());
    } catch {
      if (mine === connection) set({ problem: "pass" });
      return;
    }
    if (mine !== connection) return;
    if (snapshot.problem === "pass") set({ problem: null });
    await send({ type: "hello", pass });
    await send({ type: "status" });
  }

  // Browsing never replaces a slideshow, running, paused or ended.
  function follow() {
    if (!synced || snapshot.tv?.show || snapshot.starting || !view) return;
    const key = JSON.stringify(view);
    if (key === sentView) return;
    sentView = key;
    void send({ type: "show", view });
  }

  function reset() {
    connection += 1;
    synced = false;
    sentView = null;
    pendingPlay = null;
    helloAt = -Infinity;
  }

  function playNow(show: CastShow) {
    pendingPlay = null;
    sentView = null;
    void send({ type: "play", show });
  }

  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => snapshot,

    setSender(next: CastSenderState) {
      const was = snapshot.sender.connected;
      if (was === next.connected) {
        set({ sender: next });
        return;
      }
      reset();
      set({ sender: next, tv: null, starting: false, problem: null });
      if (next.connected) void hello();
    },

    receive(message: FromTv) {
      if (!snapshot.sender.connected) return;
      if (message.type === "error") {
        if (message.code === "pass_invalid") {
          synced = false;
          void hello();
        } else {
          pendingPlay = null;
          set({ starting: false, problem: message.code });
        }
        return;
      }
      const tv = message.state;
      const hadShow = !!snapshot.tv?.show;
      const wasSynced = synced;
      synced = tv.passExpiresAt !== null;
      set({ tv, starting: tv.show ? false : snapshot.starting, problem: null });
      if (!synced) return;
      if (pendingPlay) playNow(pendingPlay);
      // Just connected, or the slideshow was stopped: show the current page.
      else if (!tv.show && (!wasSynced || hadShow)) {
        sentView = null;
        follow();
      }
      if (needsRenewal(tv.passExpiresAt, deps.now())) void hello();
    },

    setView(next: CastView | null) {
      view = next;
      follow();
    },

    play(show: CastShow) {
      if (!snapshot.sender.connected) return;
      set({ starting: true, problem: null });
      if (synced) playNow(show);
      else pendingPlay = show;
    },

    control(action: CastControl) {
      if (action === "stop") {
        pendingPlay = null;
        set({ starting: false });
      }
      void send({ type: "control", action });
    },

    // The page is visible again: ask what the TV is doing.
    refresh() {
      void send({ type: "status" });
    },

    // Called every few seconds: retries an unanswered hello, renews an old pass.
    tick() {
      if (!synced || needsRenewal(snapshot.tv?.passExpiresAt ?? null, deps.now())) void hello();
    },

    async stop() {
      try {
        await deps.sender.endSession();
      } catch {
        set({ problem: "send" });
      }
    },
  };
}

export type CastSession = ReturnType<typeof createCastSession>;
