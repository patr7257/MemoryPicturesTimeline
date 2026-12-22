// Casting in the iPhone app, through the app's own plugin. There is no
// @capacitor/* package in the web app, so the bridge is called by the plugin's
// native names, as AppLinkListener does. A build without the plugin means
// "cannot cast": null, never an error.

import { CAST_PLUGIN, type CastSenderState, type FromTv } from "./protocol";
import { emitter, parseFromTv, type CastSender, type SessionResult } from "./sender";

export type CastBridge = {
  // The native plugins the running build has, injected by Capacitor.
  PluginHeaders?: { name?: string }[];
  addListener?: (
    plugin: string,
    event: string,
    callback: (data: unknown) => void,
  ) => unknown;
  nativePromise?: (plugin: string, method: string, args?: object) => Promise<unknown>;
};

function readState(data: unknown): CastSenderState | null {
  const d = data as Partial<CastSenderState> | null | undefined;
  if (typeof d?.available !== "boolean" || typeof d.connected !== "boolean") return null;
  return {
    asked: d.asked === true,
    available: d.available,
    connected: d.connected,
    deviceName: typeof d.deviceName === "string" ? d.deviceName : null,
  };
}

// May never settle: a build without the plugin can leave the bridge call
// unanswered, which shows no button all the same.
export async function createAppSender(bridge: CastBridge | undefined): Promise<CastSender | null> {
  if (!bridge?.nativePromise || !bridge.addListener) return null;
  if (bridge.PluginHeaders && !bridge.PluginHeaders.some((p) => p.name === CAST_PLUGIN)) return null;
  const call = (method: string, args?: object) => bridge.nativePromise!(CAST_PLUGIN, method, args);

  const states = emitter<CastSenderState>();
  const messages = emitter<FromTv>();
  let current: CastSenderState;
  const update = (data: unknown) => {
    const next = readState(data);
    if (!next) return;
    current = next;
    states.emit(next);
  };
  try {
    const first = readState(await call("getState"));
    if (!first) return null;
    current = first;
    bridge.addListener(CAST_PLUGIN, "castState", update);
    bridge.addListener(CAST_PLUGIN, "castMessage", (data) => {
      const message = parseFromTv((data as { message?: unknown } | undefined)?.message);
      if (message) messages.emit(message);
    });
    // Whatever changed before the listener was there.
    void call("getState").then(update, () => {});
  } catch {
    return null;
  }

  return {
    platform: "app",
    subscribeState(listener) {
      const remove = states.add(listener);
      listener(current);
      return remove;
    },
    subscribeMessage: messages.add,
    async requestSession() {
      const answer = (await call("requestSession")) as { result?: SessionResult } | undefined;
      // The first request is what makes iOS ask: read the state again.
      void call("getState").then(update, () => {});
      return answer?.result ?? "cancelled";
    },
    async send(message) {
      await call("send", { message: JSON.stringify(message) });
    },
    async endSession({ stopTv }) {
      await call("endSession", { stopTv });
    },
  };
}
