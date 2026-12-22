import { describe, expect, it, vi } from "vitest";

import { createBrowserSender, type CastWindow } from "./browser-sender";

function fakeWindow() {
  const listeners: (() => void)[] = [];
  const session = {
    addMessageListener: vi.fn(),
    removeMessageListener: vi.fn(),
    sendMessage: vi.fn(async () => null),
    getCastDevice: () => ({ friendlyName: "Living room" }),
  };
  let castState = "NOT_CONNECTED";
  let current: typeof session | null = null;
  const context = {
    setOptions: vi.fn(),
    getCastState: () => castState,
    getCurrentSession: () => current,
    requestSession: vi.fn(async (): Promise<unknown> => null),
    endCurrentSession: vi.fn(),
    addEventListener: (_type: string, listener: () => void) => void listeners.push(listener),
  };
  const win: CastWindow = {
    cast: {
      framework: {
        CastContext: { getInstance: () => context },
        CastContextEventType: { CAST_STATE_CHANGED: "c", SESSION_STATE_CHANGED: "s" },
      },
    },
    chrome: { cast: { AutoJoinPolicy: { ORIGIN_SCOPED: "origin_scoped" } } },
    document: { createElement: () => ({ src: "", onerror: null }), head: { appendChild: () => null } },
  };
  const connect = () => {
    castState = "CONNECTED";
    current = session;
    listeners.forEach((l) => l());
  };
  return { win, context, session, connect };
}

describe("the browser sender", () => {
  it("joins per origin, resumes, and listens once per session", async () => {
    const f = fakeWindow();
    const sender = (await createBrowserSender(f.win))!;
    expect(f.context.setOptions).toHaveBeenCalledWith({
      receiverApplicationId: "946FD569",
      autoJoinPolicy: "origin_scoped",
      resumeSavedSession: true,
    });
    const states: unknown[] = [];
    sender.subscribeState((s) => states.push(s));
    f.connect();
    f.connect();
    expect(states.at(-1)).toEqual({ asked: true, available: true, connected: true, deviceName: "Living room" });
    expect(f.session.addMessageListener).toHaveBeenCalledTimes(1);
  });

  it("treats a closed picker as cancelled and stops the TV page on end", async () => {
    const f = fakeWindow();
    const sender = (await createBrowserSender(f.win))!;
    f.context.requestSession.mockRejectedValueOnce("cancel");
    expect(await sender.requestSession()).toBe("cancelled");
    await sender.endSession({ stopTv: true });
    expect(f.context.endCurrentSession).toHaveBeenLastCalledWith(true);
    await sender.endSession({ stopTv: false });
    expect(f.context.endCurrentSession).toHaveBeenLastCalledWith(false);
  });
});
