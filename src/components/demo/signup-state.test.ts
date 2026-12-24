import { afterEach, describe, expect, it, vi } from "vitest";

import { signUpLabel } from "./signup-state";

const answers = (...list: (Response | Error)[]) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      const next = list.shift()!;
      if (next instanceof Error) throw next;
      return next;
    }),
  );
// Each test starts like a freshly opened page.
const fresh = async () => {
  vi.resetModules();
  return import("./signup-state");
};

afterEach(() => vi.unstubAllGlobals());

describe("sign-up state", () => {
  it("does not claim that sign-up is closed before the site has answered", () => {
    expect(signUpLabel(null)).toBe("Create account");
    expect(signUpLabel(true)).toBe("Create account");
    expect(signUpLabel(false)).toBe("Sign-up opens soon");
  });

  it("remembers the answer for the next button", async () => {
    const state = await fresh();
    expect(state.signupState()).toBeNull();
    answers(Response.json({ open: true }));
    expect(await state.askSignupState()).toBe(true);
    expect(state.signupState()).toBe(true);
  });

  it("keeps the last answer when a later question fails", async () => {
    const state = await fresh();
    answers(Response.json({ open: true }), new Error("offline"), new Response("", { status: 500 }), Response.json({}));
    for (let i = 0; i < 4; i++) expect(await state.askSignupState()).toBe(true);
  });

  it("stays unknown when nothing ever answers", async () => {
    const state = await fresh();
    answers(new Error("offline"));
    expect(await state.askSignupState()).toBeNull();
  });
});
