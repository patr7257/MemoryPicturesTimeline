import { describe, expect, it, vi } from "vitest";

import { eventKey } from "./key";
import { pageOf, parseCursor, rankStep, recipients, tell, withRead, type NotificationEvent, type NotificationSink } from "./rules";
import type { NotificationItem } from "./types";

// Keeps rows as the table does: one per user and key.
function fakeSink({ missing = false } = {}) {
  const rows = new Map<string, NotificationEvent>();
  const push = vi.fn<NotificationSink["push"]>(async () => 0);
  const sink: NotificationSink = {
    async add(userIds, event) {
      if (missing) return null;
      return userIds.filter((userId) => {
        const id = `${userId}|${event.key}`;
        if (rows.has(id)) return false;
        rows.set(id, event);
        return true;
      });
    },
    push,
  };
  return { sink, rows, push };
}

const shared: NotificationEvent = { type: "trip_shared", key: "k", actorId: "mom", tripId: "t1" };
const payload = { title: "T" };

describe("tell", () => {
  it("reaches the audience once each, never the person who did it", async () => {
    const { sink, rows, push } = fakeSink();
    expect(recipients(["mom", "dad", "dad"], "mom")).toEqual(["dad"]);
    await tell(sink, ["mom", "dad", "kid", "dad"], shared, payload);
    expect([...rows.keys()]).toEqual(["dad|k", "kid|k"]);
    expect(push).toHaveBeenCalledExactlyOnceWith("trip_shared", payload, ["dad", "kid"]);
  });

  it("does nothing for an empty audience, or one of only the actor", async () => {
    const { sink, rows, push } = fakeSink();
    await tell(sink, [], shared, payload);
    await tell(sink, ["mom"], shared, payload);
    expect(rows.size).toBe(0);
    expect(push).not.toHaveBeenCalled();
  });

  it("tells the same thing once, and only the newcomers when it is told again", async () => {
    const { sink, rows, push } = fakeSink();
    await tell(sink, ["dad"], shared, payload);
    await tell(sink, ["dad"], shared, payload);
    expect(push).toHaveBeenCalledTimes(1);
    await tell(sink, ["dad", "kid"], shared, payload);
    expect(push).toHaveBeenLastCalledWith("trip_shared", payload, ["kid"]);
    expect(rows.size).toBe(2);
  });

  it("still pushes while the table does not exist", async () => {
    const { sink, push } = fakeSink({ missing: true });
    await tell(sink, ["mom", "dad"], shared, payload);
    expect(push).toHaveBeenCalledExactlyOnceWith("trip_shared", payload, ["dad"]);
  });

  it("only lists without a payload", async () => {
    const { sink, rows, push } = fakeSink();
    await tell(sink, ["dad"], shared);
    expect(rows.size).toBe(1);
    expect(push).not.toHaveBeenCalled();
  });
});

describe("eventKey", () => {
  it("fits in an address, and created and tagged are two events", () => {
    expect(eventKey.vacation("t1")).toMatch(/^[0-9a-f]{32}$/);
    expect(eventKey.vacation("t1")).toBe(eventKey.vacation("t1"));
    expect(eventKey.vacation("t1")).not.toBe(eventKey.tagged("t1"));
  });
  it("puts the photos of one person, vacation and day together", () => {
    const key = eventKey.photos("t1", "mom", "2026-12-24");
    expect(eventKey.photos("t1", "mom", "2026-12-24")).toBe(key);
    expect(eventKey.photos("t1", "mom", "2026-12-25")).not.toBe(key);
    expect(eventKey.photos("t1", "dad", "2026-12-24")).not.toBe(key);
  });
  it("does not care about the order of the people who joined", () => {
    expect(eventKey.joined("f", ["a", "b"])).toBe(eventKey.joined("f", ["b", "a"]));
  });
});

describe("rankStep", () => {
  const DAY = 86_400_000;
  it("tells a higher rank once, never the same or a lower one", () => {
    expect(rankStep({ known: 3, level: 4, loginAge: 400 * DAY })).toBe("tell");
    expect(rankStep({ known: 4, level: 4, loginAge: 400 * DAY })).toBe("nothing");
    expect(rankStep({ known: 4, level: 2, loginAge: 400 * DAY })).toBe("nothing");
  });
  it("only remembers the rank an older login already had", () => {
    expect(rankStep({ known: null, level: 6, loginAge: 400 * DAY })).toBe("remember");
  });
  it("tells a new login about its first step up", () => {
    expect(rankStep({ known: null, level: 1, loginAge: DAY })).toBe("remember");
    expect(rankStep({ known: null, level: 2, loginAge: DAY })).toBe("tell");
  });
});

describe("pageOf", () => {
  const id = (n: number) => n.toString(16).padStart(32, "0");
  const item = (n: number, at = n, read = false): NotificationItem => ({
    id: id(n), type: "trip_created", title: "", text: "", href: "/", at, read,
  });
  const ids = (items: NotificationItem[]) => items.map((i) => i.id);

  it("is newest first and walks every item exactly once, also with equal times", () => {
    const all = [item(1, 5), item(2, 5), item(3, 9), item(4, 1), item(5, 5)];
    const seen: string[] = [];
    let before: NotificationItem | undefined;
    for (let i = 0; i < 5; i++) {
      const page = pageOf(all, { limit: 2, before });
      seen.push(...ids(page.items));
      before = page.items.at(-1);
      if (!page.more) break;
    }
    expect(seen).toEqual([id(3), id(5), id(2), id(1), id(4)]);
  });

  it("counts all unread ones and filters on them", () => {
    const all = [item(1, 1), item(2, 2, true), item(3, 3)];
    expect(pageOf(all, { limit: 1 })).toMatchObject({ more: true, unread: 2 });
    expect(ids(pageOf(all, { limit: 5, unread: true }).items)).toEqual([id(3), id(1)]);
  });

  it("goes on when the last item was read meanwhile", () => {
    const all = [item(1, 1), item(3, 3, true)];
    expect(ids(pageOf(all, { limit: 5, unread: true, before: item(3, 3) }).items)).toEqual([id(1)]);
  });

  it("reads only a well-formed cursor", () => {
    expect(parseCursor(`12_${id(1)}`)).toEqual({ at: 12, id: id(1) });
    for (const bad of [null, "", "12", "12_x", `x_${id(1)}`]) expect(parseCursor(bad)).toBeNull();
  });

  it("marks one or all as read", () => {
    const all = [item(1), item(2)];
    expect(withRead(all, id(1)).map((i) => i.read)).toEqual([true, false]);
    expect(withRead(all, "all").every((i) => i.read)).toBe(true);
  });
});
