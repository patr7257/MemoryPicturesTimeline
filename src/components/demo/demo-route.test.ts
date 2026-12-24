import { describe, expect, it } from "vitest";

import { familyPage, MY_FAMILY, NAV_TABS, SETTINGS_TABS } from "../../lib/nav";

import { demoRoute } from "./demo-route";

describe("demoRoute", () => {
  it("keeps every page of the app inside the example", () => {
    for (const tab of NAV_TABS) {
      expect(demoRoute(tab.href)).toBe(`/demo${tab.href}`);
    }
    expect(demoRoute("/trips/demo-trip-rome?photo=demo-photo-1")).toBe("/demo/trips/demo-trip-rome?photo=demo-photo-1");
    expect(demoRoute("/passport?person=demo-person-emil")).toBe("/demo/passport?person=demo-person-emil");
    expect(demoRoute("/slideshow")).toBe("/demo/slideshow");
  });

  it("leads every address of a family to the example's one family", () => {
    for (const address of ["/family", "/family/demo-family", "/family#people", "/people", "/members", MY_FAMILY, familyPage("demo-family")]) {
      expect(demoRoute(address)).toBe("/demo/family");
    }
  });

  it("asks for an account where something would be written", () => {
    for (const address of ["/upload", "/unsorted", "/admin", "/notifications", "/trips/x/edit", "/vacations?new=1", "/vacations?q=a&new=1#top"]) {
      expect(demoRoute(address)).toBe("ask");
    }
    for (const tab of SETTINGS_TABS) if (tab.href !== MY_FAMILY) expect(demoRoute(tab.href)).toBe("ask");
  });

  it("leaves the way out and the example's own links alone", () => {
    for (const address of ["/", "/?login=1", "/login", "/signup", "/subscriptions", "/demo", "/demo/map?person=x"]) {
      expect(demoRoute(address)).toBe("leave");
    }
  });
});
