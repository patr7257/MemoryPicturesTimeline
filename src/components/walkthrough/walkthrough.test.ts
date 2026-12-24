import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("../passport/stamps/wear.webp", () => ({ default: { src: "/wear.webp" } }));
vi.mock("../passport/passport.module.css", () => ({ default: {} }));
// Both use the @/ alias, which vitest does not know.
vi.mock("../subscriptions/PlanArt", () => ({ Scene: ({ id }: { id: string }) => `[drawing ${id}]` }));
vi.mock("../demo/AccountNeededSheet", () => ({ SignUpButton: () => "[sign up]", useInAppShell: () => false }));

import { rankProgress } from "../../lib/passport/ranks";
import { stampDesign } from "../../lib/passport/stamp-catalog";
import { RankEmblem } from "../passport/RankEmblem";
import * as samples from "./stamp-samples";
import { stepsFor } from "./steps";
import { Actions, Progress, Walkthrough } from "./Walkthrough";

const nothing = () => {};
const actions = (over: Partial<ComponentProps<typeof Actions>>) =>
  renderToStaticMarkup(
    createElement(Actions, { first: false, last: false, member: false, dark: false, onMove: nothing, onClose: nothing, onFollow: nothing, ...over }),
  );

describe("steps", () => {
  it("has at most seven, cream and dark in turn", () => {
    for (const steps of [stepsFor(false), stepsFor(true)]) {
      expect(steps.length).toBeLessThanOrEqual(7);
      steps.forEach((step, i) => expect(step.dark, step.title).toBe(i % 2 === 1));
      expect(new Set(steps.map((s) => s.title)).size).toBe(steps.length);
    }
  });

  it("draws every picture without a broken number or a request for a photo that is not there", () => {
    for (const { title, Picture } of [...stepsFor(false), ...stepsFor(true)]) {
      if (!Picture) continue;
      const html = renderToStaticMarkup(createElement(Picture));
      expect(html, title).not.toMatch(/NaN|undefined|Infinity|\/api\/img/);
      expect(html, title).not.toBe("");
    }
  });

  it("shows the emblem the passport gives that rank", () => {
    const { Picture } = stepsFor(false).find((s) => s.small === "Ranks")!;
    const emblem = renderToStaticMarkup(createElement(RankEmblem, { level: rankProgress(3640).rank.level, className: "size-full" }));
    expect(renderToStaticMarkup(createElement(Picture!))).toContain(emblem);
  });

  it("uses the stamps as the passport draws them", () => {
    for (const { stamp, design } of Object.values(samples)) expect(design, stamp.countryName).toEqual(stampDesign(stamp.countryKey));
  });
});

describe("Walkthrough", () => {
  it("starts at the first step with Skip and Next and no Back", () => {
    const html = renderToStaticMarkup(createElement(Walkthrough, { page: true, onClose: nothing, onFollow: nothing }));
    expect(html).toContain("Step 1 of 7. ");
    expect(html).toMatch(/<h1[^>]*>A trip down memory lane<\/h1>/);
    expect(html).toContain(">Skip<");
    expect(html).toContain(">Next<");
    expect(html).not.toContain('aria-label="Back"');
  });

  it("goes back and on in the middle", () => {
    const html = actions({});
    expect(html).toContain('aria-label="Back"');
    expect(html).toContain(">Next<");
  });

  it("ends a visitor's tour with the example, sign-up and login", () => {
    const html = actions({ last: true });
    expect(html).toMatch(/href="\/demo\/timeline"[^>]*>Demo tour</);
    expect(html).toContain("[sign up]");
    // Back stands in the row of dots here, not among the choices.
    expect(html).not.toContain('aria-label="Back"');
    expect(html).toContain("Already have an account?");
    expect(html).toContain('href="/?login=1"');
    expect(html).not.toContain(">Next<");
    expect(actions({ last: true, onLogin: nothing })).toMatch(/<button[^>]*>Log in here</);
  });

  it("keeps Back in the row of dots only where it is asked for", () => {
    const row = { at: 6, count: 7, dark: false };
    expect(renderToStaticMarkup(createElement(Progress, { ...row, onBack: nothing }))).toContain('aria-label="Back"');
    expect(renderToStaticMarkup(createElement(Progress, row))).not.toContain("<button");
  });

  it("ends a member's replay with Done alone", () => {
    const html = actions({ last: true, member: true });
    expect(html).toContain(">Done<");
    expect(html).not.toMatch(/Demo tour|sign up|Log in/);
  });
});
