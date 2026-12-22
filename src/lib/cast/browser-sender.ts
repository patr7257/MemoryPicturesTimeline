// Casting from a Chromium browser with Google's web sender framework. The
// script is loaded only when this is called: never for a viewer who may not
// cast, never in the iPhone shell. Checked against
// developers.google.com/cast/docs/web_sender.

import { CAST_APP_ID, CAST_NAMESPACE, type CastSenderState, type FromTv } from "./protocol";
import { emitter, parseFromTv, type CastSender } from "./sender";

export const CAST_SENDER_SCRIPT =
  "https://www.gstatic.com/cv/js/sender/v1/cast_sender.js?loadCastFramework=1";

type Session = {
  addMessageListener(namespace: string, listener: (ns: string, message: string) => void): void;
  removeMessageListener(namespace: string, listener: (ns: string, message: string) => void): void;
  sendMessage(namespace: string, data: string): Promise<unknown>;
  getCastDevice(): { friendlyName?: string };
};
type Context = {
  setOptions(options: object): void;
  getCastState(): string;
  getCurrentSession(): Session | null;
  requestSession(): Promise<unknown>;
  endCurrentSession(stopCasting: boolean): void;
  addEventListener(type: string, listener: () => void): void;
};
export type CastWindow = {
  __onGCastApiAvailable?: (available: boolean) => void;
  cast?: {
    framework: {
      CastContext: { getInstance(): Context };
      CastContextEventType: { CAST_STATE_CHANGED: string; SESSION_STATE_CHANGED: string };
    };
  };
  chrome?: { cast?: { AutoJoinPolicy: { ORIGIN_SCOPED: string } } };
  document: {
    createElement(tag: "script"): { src: string; onerror: unknown };
    head: { appendChild(node: never): unknown };
  };
};

let framework: Promise<boolean> | null = null;

function loadFramework(win: CastWindow): Promise<boolean> {
  if (win.cast?.framework) return Promise.resolve(true);
  framework ??= new Promise((resolve) => {
    win.__onGCastApiAvailable = (available) => resolve(available);
    const script = win.document.createElement("script");
    script.src = CAST_SENDER_SCRIPT;
    script.onerror = () => {
      framework = null;
      resolve(false);
    };
    win.document.head.appendChild(script as never);
  });
  return framework;
}

export async function createBrowserSender(win: CastWindow): Promise<CastSender | null> {
  const available = await loadFramework(win);
  const cast = win.cast?.framework;
  const policy = win.chrome?.cast?.AutoJoinPolicy;
  if (!available || !cast || !policy) return null;

  const context = cast.CastContext.getInstance();
  context.setOptions({
    receiverApplicationId: CAST_APP_ID,
    // Any tab of this site joins the running session, also after a reload.
    autoJoinPolicy: policy.ORIGIN_SCOPED,
    resumeSavedSession: true,
  });

  const states = emitter<CastSenderState>();
  const messages = emitter<FromTv>();
  const onMessage = (_ns: string, raw: string) => {
    const message = parseFromTv(raw);
    if (message) messages.emit(message);
  };
  let attached: Session | null = null;

  function read(): CastSenderState {
    const state = context.getCastState();
    const session = context.getCurrentSession();
    const connected = state === "CONNECTED" && session !== null;
    return {
      // There is no permission question to wait for in a browser.
      asked: true,
      available: state !== "NO_DEVICES_AVAILABLE",
      connected,
      deviceName: connected ? (session.getCastDevice().friendlyName ?? null) : null,
    };
  }

  // Listen on the session before anyone hears it is connected.
  function refresh() {
    const session = context.getCurrentSession();
    if (session !== attached) {
      attached?.removeMessageListener(CAST_NAMESPACE, onMessage);
      session?.addMessageListener(CAST_NAMESPACE, onMessage);
      attached = session;
    }
    states.emit(read());
  }
  context.addEventListener(cast.CastContextEventType.CAST_STATE_CHANGED, refresh);
  context.addEventListener(cast.CastContextEventType.SESSION_STATE_CHANGED, refresh);
  refresh();

  return {
    platform: "browser",
    subscribeState(listener) {
      const remove = states.add(listener);
      listener(read());
      return remove;
    },
    subscribeMessage: messages.add,
    async requestSession() {
      try {
        const error = await context.requestSession();
        if (!error) return "connected";
        throw error;
      } catch (error) {
        const code = typeof error === "string" ? error : (error as { code?: string })?.code;
        if (code === "cancel") return "cancelled";
        if (code === "receiver_unavailable") return "no_devices";
        throw error;
      }
    },
    async send(message) {
      const session = context.getCurrentSession();
      if (!session) throw new Error("not connected");
      const error = await session.sendMessage(CAST_NAMESPACE, JSON.stringify(message));
      if (error) throw new Error(String(error));
    },
    async endSession({ stopTv }) {
      // "Should the receiver application be stopped or just disconnected."
      context.endCurrentSession(stopTv);
    },
  };
}
