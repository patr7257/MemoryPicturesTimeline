import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

// The path alias is not set up in the tests, so every import of the bar is given here.
const api = vi.hoisted(() => ({ current: null as unknown }));
vi.mock("next/navigation", () => ({ usePathname: () => "/map" }));
vi.mock("@/components/cast/CastProvider", () => ({ useCast: () => api.current }));
vi.mock("@/lib/cast/remote-core", () => vi.importActual("./remote-core"));
vi.mock("@/lib/utils", () => vi.importActual("../utils"));
vi.mock("@/components/ui/button", () => ({
  Button: ({ children }: { children: string }) => createElement("button", null, children),
}));

import { CastBar } from "../../components/cast/CastBar";

const sender = { asked: true, available: true, connected: true, deviceName: "Living room" };
const shown = (snapshot: object) => {
  api.current = { snapshot: { sender, tv: null, starting: false, takenOver: false, ...snapshot } };
  const html = renderToStaticMarkup(createElement(CastBar));
  return {
    buttons: Array.from(html.matchAll(/<button>(.*?)<\/button>/g), (m) => m[1]),
    text: html.replace(/<button>.*?<\/button>/g, "").replace(/<[^>]+>/g, " ").trim().replace(/\s+/g, " "),
  };
};

it("says who has the TV and offers to take over or to leave", () => {
  expect(shown({ takenOver: true })).toEqual({
    text: "Someone else is using Living room",
    buttons: ["Take over", "Stop casting"],
  });
  expect(shown({})).toEqual({ text: "On Living room Connected", buttons: ["Stop casting"] });
});
