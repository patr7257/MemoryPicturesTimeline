import { describe, expect, it } from "vitest";

import { DEMO_TRIPS } from "../../lib/demo/data";

import { DEMO_UNREAD, demoNotifications } from "./demo-notifications";

describe("the bell of the example", () => {
  // Also on New Year's Day and on the day a vacation began.
  it.each(["2026-12-24T12:00:00Z", "2027-01-01T00:30:00Z", "2027-07-18T09:00:00Z"])("has five believable ones at %s", (iso) => {
    const now = Date.parse(iso);
    const items = demoNotifications(now);
    expect(items).toHaveLength(5);
    expect(new Set(items.map((i) => i.type)).size).toBe(5);
    expect(items.filter((i) => !i.read)).toHaveLength(DEMO_UNREAD);
    items.forEach((item, i) => {
      expect(item.at).toBeLessThanOrEqual(i === 0 ? now : items[i - 1].at);
      expect(item.text).not.toMatch(/undefined|NaN|^ /);
      expect(item.href).toMatch(/^\/demo\//);
      const trip = /^\/demo\/trips\/([^?]+)/.exec(item.href)?.[1];
      if (trip) expect(DEMO_TRIPS.map((t) => t.id)).toContain(trip);
    });
  });
});
