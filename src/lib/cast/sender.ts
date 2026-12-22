// What the web app needs from whatever does the casting: Google's web sender in
// a browser (browser-sender.ts) or the app's own plugin (app-sender.ts).

import {
  CAST_PROTOCOL_VERSION,
  type CastSenderState,
  type FromTv,
  type ToTv,
} from "./protocol";

export type CastPlatform = "browser" | "app";
export type SessionResult = "connected" | "cancelled" | "no_devices";

export type CastSender = {
  platform: CastPlatform;
  // Called with the current state at once, then on every change.
  subscribeState(listener: (state: CastSenderState) => void): () => void;
  subscribeMessage(listener: (message: FromTv) => void): () => void;
  requestSession(): Promise<SessionResult>;
  send(message: ToTv): Promise<void>;
  // stopTv also stops the TV page; without it only this phone leaves.
  endSession(options: { stopTv: boolean }): Promise<void>;
};

export const NOT_CASTING: CastSenderState = {
  asked: false,
  available: false,
  connected: false,
  deviceName: null,
};

// A message from the TV, or null for anything else.
export function parseFromTv(raw: unknown): FromTv | null {
  let data = raw;
  if (typeof data === "string") {
    try {
      data = JSON.parse(data);
    } catch {
      return null;
    }
  }
  if (typeof data !== "object" || data === null) return null;
  const m = data as { v?: unknown; type?: unknown; state?: unknown; code?: unknown };
  if (m.v !== CAST_PROTOCOL_VERSION) return null;
  if (m.type === "state" && typeof m.state === "object" && m.state !== null) return data as FromTv;
  if (m.type === "error" && typeof m.code === "string") return data as FromTv;
  return null;
}

// A set of listeners that replays the last value to a newcomer when asked to.
export function emitter<T>() {
  const listeners = new Set<(value: T) => void>();
  return {
    emit(value: T) {
      for (const listener of listeners) listener(value);
    },
    add(listener: (value: T) => void): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
