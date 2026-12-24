import { describe, expect, it } from "vitest";

import {
  activeSection,
  ADMIN_TAB,
  appPath,
  desktopTabs,
  inSettings,
  NAV_TABS,
  PHONE_TABS,
  phoneSection,
  SETTINGS_TABS,
  settingsBackHref,
  slideshowHref,
  viewerInitial,
} from "./nav";

describe("activeSection", () => {
  it("treats / as the timeline", () => {
    expect(activeSection("/")).toBe("timeline");
  });

  it("ignores query strings and hashes", () => {
    expect(activeSection("/timeline?person=x")).toBe("timeline");
    expect(activeSection("/map#top")).toBe("map");
  });

  it("maps top-level sections", () => {
    expect(activeSection("/timeline")).toBe("timeline");
    expect(activeSection("/vacations")).toBe("vacations");
    expect(activeSection("/upload")).toBe("upload");
    expect(activeSection("/unsorted")).toBe("upload");
    expect(activeSection("/map")).toBe("map");
    expect(activeSection("/family")).toBe("family");
    expect(activeSection("/people")).toBe("family");
    expect(activeSection("/members")).toBe("family");
    expect(activeSection("/settings")).toBe("settings");
    expect(activeSection("/notifications")).toBe("settings");
    expect(activeSection("/countries")).toBe("countries");
    expect(activeSection("/passport")).toBe("passport");
    expect(activeSection("/admin")).toBe("admin");
  });

  it("counts every trip page as vacations", () => {
    expect(activeSection("/trips/abc")).toBe("vacations");
    expect(activeSection("/trips/abc/edit")).toBe("vacations");
    expect(activeSection("/trips/abc/slideshow")).toBe("vacations");
  });

  it("counts every settings page, and the old account address", () => {
    for (const tab of SETTINGS_TABS) expect(activeSection(tab.href)).toBe("settings");
    expect(activeSection("/account")).toBe("settings");
  });

  it("does not match on a shared prefix", () => {
    expect(activeSection("/mapping")).toBeNull();
    expect(activeSection("/peoples")).toBeNull();
  });

  it("returns null for unknown paths", () => {
    expect(activeSection("/nope")).toBeNull();
    expect(activeSection("/login")).toBeNull();
  });

  it("tolerates a trailing slash", () => {
    expect(activeSection("/vacations/")).toBe("vacations");
  });
});

describe("appPath", () => {
  it("marks the tab of the page the example shows", () => {
    expect(activeSection(appPath("/demo/map"))).toBe("map");
    expect(activeSection(appPath("/demo/trips/demo-trip-rome/slideshow"))).toBe("vacations");
    expect(appPath("/demo")).toBe("/");
  });

  it("leaves every other address alone", () => {
    for (const path of ["/", "/map", "/demographics", "/trips/demo"]) expect(appPath(path)).toBe(path);
  });

  it("is never where Back in the real settings goes", () => {
    expect(settingsBackHref("/demo/map")).toBe("/timeline");
  });
});

describe("NAV_TABS", () => {
  it("lists the desktop tabs in the agreed order", () => {
    expect(NAV_TABS.map((t) => t.key)).toEqual([
      "timeline",
      "vacations",
      "upload",
      "passport",
      "map",
      "countries",
      "family",
    ]);
  });

  it("labels the tabs", () => {
    expect(NAV_TABS.map((t) => t.label)).toEqual(["Timeline", "Vacations", "Upload images", "Passport", "Map", "Countries", "Family"]);
  });

  it("puts Countries directly after Map", () => {
    const i = NAV_TABS.findIndex((t) => t.key === "map");
    expect(NAV_TABS[i + 1]).toEqual({ key: "countries", href: "/countries", label: "Countries" });
  });
});

describe("desktopTabs", () => {
  it("adds the admin tab last, for a super admin only", () => {
    expect(desktopTabs("super_admin").map((t) => t.key)).toEqual([
      "timeline",
      "vacations",
      "upload",
      "passport",
      "map",
      "countries",
      "family",
      "admin",
    ]);
    expect(desktopTabs("super_admin")).toContain(ADMIN_TAB);
    expect(ADMIN_TAB).toEqual({ key: "admin", href: "/admin", label: "Admin" });
  });

  it("leaves the tabs unchanged for a member", () => {
    expect(desktopTabs("member")).toBe(NAV_TABS);
    expect(NAV_TABS.some((t) => t.key === "admin")).toBe(false);
  });
});

describe("phone bottom bar", () => {
  it("lists the main pages, without uploading or admin", () => {
    expect(PHONE_TABS.map((t) => t.key)).toEqual(["timeline", "vacations", "passport", "map", "countries", "family"]);
  });

  it("counts uploading as Vacations", () => {
    expect(phoneSection("upload")).toBe("vacations");
    expect(phoneSection("map")).toBe("map");
    expect(phoneSection(null)).toBeNull();
  });
});

describe("inSettings", () => {
  it("is true on every settings page", () => {
    for (const tab of SETTINGS_TABS) expect(inSettings(tab.href)).toBe(true);
  });

  it("is false elsewhere", () => {
    expect(inSettings("/timeline")).toBe(false);
    expect(inSettings("/settingsx")).toBe(false);
  });
});

describe("settingsBackHref", () => {
  it("returns the last page with its query", () => {
    expect(settingsBackHref("/map?person=a&match=all")).toBe("/map?person=a&match=all");
    expect(settingsBackHref("/trips/abc")).toBe("/trips/abc");
  });

  it("goes to the timeline on a direct visit", () => {
    expect(settingsBackHref(null)).toBe("/timeline");
    expect(settingsBackHref("")).toBe("/timeline");
  });

  it("never goes to settings, an unknown page or another site", () => {
    for (const last of ["/settings", "/settings/family", "/account", "/nope", "//evil.example", "https://evil.example"]) {
      expect(settingsBackHref(last)).toBe("/timeline");
    }
  });
});

describe("slideshowHref", () => {
  it("keeps person and match, and nothing else", () => {
    expect(slideshowHref("person=a&person=b&match=all&q=rome&new=1")).toBe("/slideshow?person=a&person=b&match=all");
    expect(slideshowHref("?person=a")).toBe("/slideshow?person=a");
  });

  it("is bare without a filter", () => {
    expect(slideshowHref("")).toBe("/slideshow");
    expect(slideshowHref("q=rome")).toBe("/slideshow");
  });
});

describe("viewerInitial", () => {
  it("prefers the name, then the email", () => {
    expect(viewerInitial("patrick", "x@y.dk")).toBe("P");
    expect(viewerInitial("  ", "mette@y.dk")).toBe("M");
    expect(viewerInitial("", "")).toBe("?");
  });
});
