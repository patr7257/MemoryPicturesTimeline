import { afterEach, describe, expect, it, vi } from "vitest";

// The path alias is not set up in the tests.
vi.mock("@/lib/signup", () => vi.importActual("../../../lib/signup"));

import { GET } from "./route";

afterEach(() => vi.unstubAllEnvs());

describe("/signup/state", () => {
  it.each([
    ["1", true],
    ["0", false],
    ["true", false],
    ["", false],
  ])("SIGNUP_OPEN=%j answers open %s", async (value, open) => {
    vi.stubEnv("SIGNUP_OPEN", value);
    expect(await GET().json()).toEqual({ open });
  });
});
