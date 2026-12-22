import { describe, expect, it, vi } from "vitest";

import { createAppSender, type CastBridge } from "./app-sender";

const state = { asked: false, available: false, connected: false, deviceName: null };

describe("an app build without the plugin cannot cast", () => {
  it("has no bridge", async () => {
    expect(await createAppSender(undefined)).toBeNull();
  });
  it("does not list the plugin: nothing is called", async () => {
    const nativePromise = vi.fn();
    const bridge: CastBridge = { PluginHeaders: [{ name: "App" }], nativePromise, addListener: vi.fn() };
    expect(await createAppSender(bridge)).toBeNull();
    expect(nativePromise).not.toHaveBeenCalled();
  });
  it("rejects getState: null, no listener, no error", async () => {
    const addListener = vi.fn();
    const bridge: CastBridge = { nativePromise: () => Promise.reject(new Error("not implemented")), addListener };
    expect(await createAppSender(bridge)).toBeNull();
    expect(addListener).not.toHaveBeenCalled();
  });
});

it("talks to the plugin by its names", async () => {
  const listeners = new Map<string, (data: unknown) => void>();
  const nativePromise = vi.fn(async (_plugin: string, method: string) =>
    method === "getState" ? state : { result: "no_devices" },
  );
  const sender = await createAppSender({
    PluginHeaders: [{ name: "MemoriesCast" }],
    nativePromise,
    addListener: (_plugin, event, callback) => listeners.set(event, callback),
  });
  const messages: unknown[] = [];
  const states: unknown[] = [];
  sender!.subscribeMessage((m) => messages.push(m));
  sender!.subscribeState((s) => states.push(s));
  listeners.get("castState")!({ ...state, asked: true, available: true });
  listeners.get("castMessage")!({ message: '{"v":1,"type":"error","code":"not_found"}' });
  expect(states).toEqual([state, { ...state, asked: true, available: true }]);
  expect(messages).toEqual([{ v: 1, type: "error", code: "not_found" }]);
  expect(await sender!.requestSession()).toBe("no_devices");
  await sender!.send({ v: 1, type: "status" });
  expect(nativePromise).toHaveBeenCalledWith("MemoriesCast", "send", { message: '{"v":1,"type":"status"}' });
  await sender!.endSession({ stopTv: false });
  expect(nativePromise).toHaveBeenLastCalledWith("MemoriesCast", "endSession", { stopTv: false });
});
