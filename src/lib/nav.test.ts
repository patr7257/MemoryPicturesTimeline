import { describe, expect, it } from "vitest";

import {
  activeSection,
  appPath,
  familyPage,
  inAccountMenu,
  inSettings,
  NAV_TABS,
  onSettingsTab,
  SETTINGS_TABS,
  settingsBackHref,
  slideshowHref,
  tabSection,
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
    expect(activeSection("/notifications")).toBe("notifications");
    expect(inAccountMenu(activeSection("/notifications"))).toBe(false);
    expect(settingsBackHref("/notifications")).toBe("/notifications");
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
  it("lists the main pages in the agreed order", () => {
    expect(NAV_TABS.map((t) => t.label)).toEqual(["Timeline", "Vacations", "Passport", "Map", "Countries"]);
  });

  it("gives every tab an address in its own section", () => {
    for (const tab of NAV_TABS) expect(activeSection(tab.href)).toBe(tab.key);
  });
});

describe("tabSection", () => {
  it("counts uploading as Vacations", () => {
    expect(tabSection(activeSection("/upload"))).toBe("vacations");
    expect(tabSection(activeSection("/unsorted"))).toBe("vacations");
    expect(tabSection("map")).toBe("map");
    expect(tabSection(null)).toBeNull();
  });
});

describe("inAccountMenu", () => {
  it("is true for the pages behind the avatar", () => {
    for (const path of ["/family", "/family/abc", "/admin", "/settings", familyPage("abc")]) {
      expect(inAccountMenu(activeSection(path))).toBe(true);
    }
  });

  it("is false on the main pages, on uploading and on unknown pages", () => {
    for (const path of [...NAV_TABS.map((t) => t.href), "/upload", "/nope"]) {
      expect(inAccountMenu(activeSection(path))).toBe(false);
    }
  });
});

describe("SETTINGS_TABS", () => {
  it("lists the settings in the agreed order", () => {
    expect(SETTINGS_TABS.map((t) => t.label)).toEqual(["Profile", "My family", "Sign-in", "Notifications", "Subscription"]);
  });

  it("marks exactly one tab on every settings page, also on one family's page", () => {
    const marked = (path: string) => SETTINGS_TABS.filter((t) => onSettingsTab(t.href, path)).map((t) => t.label);
    for (const tab of SETTINGS_TABS) expect(marked(tab.href)).toEqual([tab.label]);
    expect(marked(familyPage("abc"))).toEqual(["My family"]);
    expect(marked("/settings/my-familyx")).toEqual([]);
  });
});

describe("inSettings", () => {
  it("is true on every settings page", () => {
    for (const tab of SETTINGS_TABS) expect(inSettings(tab.href)).toBe(true);
  });

  it("is false elsewhere", () => {
    expect(inSettings("/timeline")).toBe(false);
    expect(inSettings("/demo/family")).toBe(false);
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
    for (const last of ["/settings", familyPage("abc"), "/family/abc", "/account", "/nope", "//evil.example", "https://evil.example"]) {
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
