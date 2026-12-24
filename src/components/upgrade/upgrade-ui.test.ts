import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const shell = vi.hoisted(() => ({ inApp: false }));
vi.mock("@/lib/utils", () => vi.importActual("../../lib/utils"));
vi.mock("@/components/ui/button", () => vi.importActual("../ui/button"));
vi.mock("@/components/subscriptions/plan-parts", () => vi.importActual("../subscriptions/plan-parts"));
vi.mock("@/components/subscriptions/WebOnly", () => vi.importActual("../subscriptions/WebOnly"));
vi.mock("@/components/vacations/ResponsiveDialog", () => ({}));
vi.mock("@/components/demo/AccountNeededSheet", () => ({ useInAppShell: () => shell.inApp }));

import { lockedOffers } from "../../lib/upgrade";
import { PlanLock } from "./PlanLock";
import { UpgradeBody } from "./UpgradeDialog";
import { UpgradeProvider } from "./UpgradeProvider";

const text = (html: string) => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
const lock = (plan: "basic" | "explorer") =>
  renderToStaticMarkup(
    createElement(UpgradeProvider, { locked: lockedOffers({ planId: plan }, false), children: createElement(PlanLock, { feature: "countries" }) }),
  );
const body = () =>
  renderToStaticMarkup(createElement(UpgradeBody, { offer: lockedOffers({ planId: "basic" }, false).countries!, onClose: () => {} }));

beforeEach(() => {
  shell.inApp = false;
});

describe("PlanLock", () => {
  it("says locked and names the plan, only on what is locked", () => {
    expect(text(lock("basic"))).toBe(", locked, part of Explorer");
    expect(lock("explorer")).toBe("");
    // The example has no provider.
    expect(renderToStaticMarkup(createElement(PlanLock, { feature: "countries" }))).toBe("");
  });
});

describe("the popup", () => {
  it("shows both prices, says honestly that it cannot be bought, and leads to all plans", () => {
    const html = body();
    for (const s of ["19 kr", "190 kr", "Opens soon", "Not now", "cannot be bought yet", 'href="/settings/subscription"']) expect(html).toContain(s);
  });

  it("shows no price, button or link in the iPhone app, also when the server did not know it", () => {
    shell.inApp = true;
    expect(body()).not.toMatch(/\d kr|Opens soon|\/settings|bought/);
    expect(text(body())).toContain("Explorer holds");
  });
});
