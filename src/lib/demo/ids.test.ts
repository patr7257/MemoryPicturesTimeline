import { describe, expect, it } from "vitest";

import { imgUrl } from "../img-url";
import { demoHref, isDemoId, tripHref } from "./ids";

const UUID = "3f2b8c1e-9a4d-4c6b-8f10-2d7e5a9b0c31";

describe("example ids", () => {
  it("tells example ids from uuids", () => {
    expect(isDemoId("demo-photo-rome-1")).toBe(true);
    expect(isDemoId(UUID)).toBe(false);
  });

  it("builds addresses inside the example only for example ids", () => {
    expect(demoHref("/timeline")).toBe("/demo/timeline");
    expect(tripHref("demo-trip-rome")).toBe("/demo/trips/demo-trip-rome");
    expect(tripHref(UUID)).toBe(`/trips/${UUID}`);
  });

  it("serves example photos as static files", () => {
    expect(imgUrl("demo-photo-rome-1", 400)).toBe("/demo-photos/demo-photo-rome-1-400.webp");
    expect(imgUrl("demo-photo-rome-1", 1200)).toBe("/demo-photos/demo-photo-rome-1-1200.webp");
    expect(imgUrl("demo-photo-rome-1", "orig")).toBe("/demo-photos/demo-photo-rome-1-1200.webp");
  });

  it("keeps real photos on the authenticated proxy", () => {
    expect(imgUrl(UUID, 400)).toBe(`/api/img/${UUID}/400`);
    expect(imgUrl(UUID, 1200)).toBe(`/api/img/${UUID}/1200`);
    expect(imgUrl(UUID, "orig")).toBe(`/api/img/${UUID}/orig`);
  });
});
