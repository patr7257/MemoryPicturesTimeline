import { describe, expect, it, vi } from "vitest";

import type { CapacityFacts, CapacityWarning } from "./capacity";
import { sendCapacityWarnings, type CapacityMailDeps } from "./capacity-mail";
import { DATABASE_LIMIT_BYTES, GB } from "./plans";

const calm: CapacityFacts = { totalBytes: GB, databaseBytes: 0, families: [] };
const tight: CapacityFacts = { totalBytes: 9 * GB, databaseBytes: 0.9 * DATABASE_LIMIT_BYTES, families: [] };

// claimed: what the log holds, as claim and release would leave it.
function fakes(facts: CapacityFacts, over: Partial<CapacityMailDeps> = {}) {
  const claimed = new Set<string>();
  const send = vi.fn(async (_subject: string, _text: string) => true);
  const deps: CapacityMailDeps = {
    read: async () => facts,
    claim: async (w: CapacityWarning) => !claimed.has(w.key) && Boolean(claimed.add(w.key)),
    release: async (w: CapacityWarning) => void claimed.delete(w.key),
    send,
    adminUrl: "https://app.example/admin",
    ...over,
  };
  return { deps, claimed, send };
}

describe("sendCapacityWarnings", () => {
  it("sends nothing while there is room", async () => {
    const { deps, send } = fakes(calm);
    expect(await sendCapacityWarnings(deps)).toBe(0);
    expect(send).not.toHaveBeenCalled();
  });

  it("puts every warning in one mail, with the way to the numbers", async () => {
    const { deps, send } = fakes(tight);
    expect(await sendCapacityWarnings(deps)).toBe(2);
    expect(send).toHaveBeenCalledTimes(1);
    const [subject, text] = send.mock.calls[0];
    expect(subject).toBe("2 things are filling up");
    expect(text).toContain("The database is 90% full");
    expect(text).toContain("90% of the free photo storage is used");
    expect(text).toContain("https://app.example/admin");
  });

  it("does not repeat what was already claimed", async () => {
    const { deps, send, claimed } = fakes(tight);
    claimed.add("database");
    expect(await sendCapacityWarnings(deps)).toBe(1);
    expect(send.mock.calls[0][0]).toBe("90% of the free photo storage is used");
    expect(await sendCapacityWarnings(deps)).toBe(0);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("gives the claims back when the mail fails", async () => {
    for (const send of [async () => false, async () => Promise.reject(new Error("offline"))]) {
      const { deps, claimed } = fakes(tight, { send });
      expect(await sendCapacityWarnings(deps)).toBe(0);
      expect(claimed.size).toBe(0);
    }
  });
});
