import { afterEach, describe, expect, it, vi } from "vitest";

import { parsePassportMemory, planReveal, readPassportMemory, writePassportMemory } from "./seen";

const stamps = (...ids: string[]) => ids.map((id) => ({ id }));

describe("planReveal", () => {
  it("shows nothing on the first visit ever", () => {
    expect(planReveal(null, stamps("a", "b"), 4)).toEqual({ press: [], newRank: false });
  });

  it("presses what is new, in passport order", () => {
    expect(planReveal({ stamps: ["b"], rank: 2 }, stamps("a", "b", "c"), 2)).toEqual({
      press: ["a", "c"],
      newRank: false,
    });
  });

  it("presses at most three, the latest ones", () => {
    expect(planReveal({ stamps: [], rank: 1 }, stamps("a", "b", "c", "d", "e"), 1).press).toEqual(["c", "d", "e"]);
  });

  it("celebrates a higher rank and never a lower one", () => {
    expect(planReveal({ stamps: [], rank: 3 }, [], 4).newRank).toBe(true);
    expect(planReveal({ stamps: [], rank: 3 }, [], 3).newRank).toBe(false);
    expect(planReveal({ stamps: [], rank: 3 }, [], 2).newRank).toBe(false);
  });
});

describe("memory", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("reads only what it wrote", () => {
    expect(parsePassportMemory('{"stamps":["a",3],"rank":2}')).toEqual({ stamps: ["a"], rank: 2 });
    for (const bad of [null, "", "x", "null", "[]", '{"stamps":"a","rank":1}', '{"stamps":[]}']) {
      expect(parsePassportMemory(bad)).toBeNull();
    }
  });

  it("keeps each person apart", () => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
    });
    writePassportMemory("maja", { stamps: ["a"], rank: 2 });
    expect(readPassportMemory("maja")).toEqual({ stamps: ["a"], rank: 2 });
    expect(readPassportMemory("emil")).toBeNull();
  });

  it("survives blocked storage", () => {
    const blocked = () => {
      throw new Error("blocked");
    };
    vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });
    expect(() => writePassportMemory("maja", { stamps: [], rank: 1 })).not.toThrow();
    expect(readPassportMemory("maja")).toBeNull();
  });
});
