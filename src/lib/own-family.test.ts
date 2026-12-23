import { describe, expect, it } from "vitest";

import { ADMIN_NEEDS_LOGIN, decideRemove, decideRole, LAST_ADMIN, NOT_YOURSELF, PERSON_GONE } from "./own-family";

const ann = { personId: "ann", role: "admin", hasLogin: true };
const bo = { personId: "bo", role: "member", hasLogin: true };
const kid = { personId: "kid", role: "member", hasLogin: false };

describe("decideRole", () => {
  it("promotes someone with a login, not someone without", () => {
    expect(decideRole([ann, bo, kid], "bo", "admin")).toEqual({ ok: true });
    expect(decideRole([ann, bo, kid], "kid", "admin")).toEqual({ ok: false, error: ADMIN_NEEDS_LOGIN });
  });
  it("keeps the last admin", () => {
    expect(decideRole([ann, bo], "ann", "member")).toEqual({ ok: false, error: LAST_ADMIN });
    expect(decideRole([ann, { ...bo, role: "admin" }], "ann", "member")).toEqual({ ok: true });
  });
  it("does not count an admin who can no longer log in", () => {
    expect(decideRole([ann, { ...bo, role: "admin", hasLogin: false }], "ann", "member")).toEqual({ ok: false, error: LAST_ADMIN });
  });
  it("refuses someone outside the family", () => {
    expect(decideRole([ann], "stranger", "admin")).toEqual({ ok: false, error: PERSON_GONE });
  });
});

describe("decideRemove", () => {
  it("removes a member, and another admin", () => {
    expect(decideRemove([ann, bo], "bo", "ann")).toEqual({ ok: true });
    expect(decideRemove([ann, { ...bo, role: "admin" }], "bo", "ann")).toEqual({ ok: true });
  });
  it("never removes yourself or someone outside the family", () => {
    expect(decideRemove([ann, bo], "ann", "ann")).toEqual({ ok: false, error: NOT_YOURSELF });
    expect(decideRemove([ann], "stranger", "ann")).toEqual({ ok: false, error: PERSON_GONE });
  });
});
