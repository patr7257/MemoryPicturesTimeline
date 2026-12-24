import { describe, expect, it } from "vitest";

import { previewPlan, previewResponse } from "./plan-preview";

describe("the preview of a personal plan", () => {
  it("is dead everywhere but in development", () => {
    for (const env of ["production", "test", "", undefined]) {
      for (const plan of ["basic", "explorer", "globetrotter", "off"]) {
        expect(previewPlan(env, plan), String(env)).toBeNull();
        const res = previewResponse(env, plan);
        expect(res.status).toBe(404);
        expect(res.headers.get("set-cookie")).toBeNull();
      }
    }
  });

  it("reads the three plans and nothing else", () => {
    for (const plan of ["basic", "explorer", "globetrotter"]) expect(previewPlan("development", plan)).toBe(plan);
    for (const value of ["", "founder", "off", undefined]) expect(previewPlan("development", value)).toBeNull();
  });

  it("sets the cookie, and clears it with off", () => {
    const on = previewResponse("development", "basic");
    expect([on.status, on.headers.get("location")]).toEqual([307, "/timeline"]);
    expect(on.headers.get("set-cookie")).toContain("vt.plan-preview=basic;");
    expect(previewResponse("development", "off").headers.get("set-cookie")).toContain("Max-Age=0");
    expect(previewResponse("development", "gold").status).toBe(404);
  });
});
