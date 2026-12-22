// The Swift side repeats names from src/lib/cast/protocol.ts and cannot be compiled on Windows.
// This keeps the two in step. Run: node --test mobile/plugins/memories-cast/contract.test.mjs

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const protocol = read("../../../src/lib/cast/protocol.ts");
const swift = read("./ios/Sources/MemoriesCastPlugin/MemoriesCastPlugin.swift");
const plist = read("../../ios/App/App/Info.plist");

function constant(name) {
  const match = protocol.match(new RegExp(`export const ${name} = "([^"]+)"`));
  assert.ok(match, `${name} not found in protocol.ts`);
  return match[1];
}

test("the receiver id, the namespace and the plugin name match the contract", () => {
  assert.ok(swift.includes(`receiverId = "${constant("CAST_APP_ID")}"`));
  assert.ok(swift.includes(`castNamespace = "${constant("CAST_NAMESPACE")}"`));
  assert.ok(swift.includes(`jsName = "${constant("CAST_PLUGIN")}"`));
});

test("every method in the contract is registered and written", () => {
  const registered = [...swift.matchAll(/CAPPluginMethod\(name: "(\w+)"/g)].map((m) => m[1]);
  assert.deepEqual(registered, ["getState", "requestSession", "send", "endSession"]);
  for (const name of registered) {
    assert.match(protocol, new RegExp(`\\b${name}\\(`));
    assert.ok(swift.includes(`@objc func ${name}(_ call: CAPPluginCall)`));
  }
});

test("only the events, results and state fields of the contract are sent", () => {
  const unique = (regex) => [...new Set([...swift.matchAll(regex)].map((m) => m[1]))].sort();
  assert.deepEqual(unique(/notifyListeners\("(\w+)"/g), ["castMessage", "castState"]);
  assert.deepEqual(unique(/(?:finish\(|"result": )"(\w+)"/g), ["cancelled", "connected", "no_devices"]);
  const fields = protocol.match(/export type CastSenderState = \{([^}]+)\}/)[1];
  for (const [, field] of fields.matchAll(/^\s*(\w+):/gm)) {
    assert.ok(swift.includes(`"${field}": `), `${field} is not in the state`);
  }
});

test("the TV page is stopped only when the site asks for it", () => {
  assert.ok(protocol.includes("endSession({ stopTv })"));
  assert.ok(swift.includes('call.getBool("stopTv")'));
  const passed = [...swift.matchAll(/endSessionAndStopCasting\((\w+)\)/g)].map((m) => m[1]).sort();
  assert.deepEqual(passed, ["false", "stopTv"]);
});

test("Info.plist lets iOS look for the receiver", () => {
  assert.ok(plist.includes("<string>_googlecast._tcp</string>"));
  assert.ok(plist.includes(`<string>_${constant("CAST_APP_ID")}._googlecast._tcp</string>`));
  assert.ok(plist.includes("<key>NSLocalNetworkUsageDescription</key>"));
});
