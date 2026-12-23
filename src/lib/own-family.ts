// What an admin of a family that runs itself may change. Pure, unit tested;
// src/actions/own-family.ts looks the facts up and writes.
export type FamilyRole = "admin" | "member";

export type FamilyMemberFacts = { personId: string; role: string; hasLogin: boolean };

export const NOT_FAMILY_ADMIN = "Only an admin of this family can do this";
export const LAST_ADMIN = "A family needs at least one admin. Make someone else admin first.";
export const NOT_YOURSELF = "You cannot remove yourself";
export const ADMIN_NEEDS_LOGIN = "Invite them by email first: an admin needs a login";
export const PERSON_GONE = "That person is not in this family any more";

type Decision = { ok: true } | { ok: false; error: string };
const no = (error: string): Decision => ({ ok: false, error });

const otherAdmin = (list: readonly FamilyMemberFacts[], personId: string): boolean =>
  list.some((m) => m.personId !== personId && m.role === "admin" && m.hasLogin);

export function decideRole(list: readonly FamilyMemberFacts[], personId: string, role: FamilyRole): Decision {
  const target = list.find((m) => m.personId === personId);
  if (!target) return no(PERSON_GONE);
  if (role === "admin") return target.hasLogin ? { ok: true } : no(ADMIN_NEEDS_LOGIN);
  return target.role !== "admin" || otherAdmin(list, personId) ? { ok: true } : no(LAST_ADMIN);
}

export function decideRemove(list: readonly FamilyMemberFacts[], personId: string, selfId: string | null): Decision {
  if (personId === selfId) return no(NOT_YOURSELF);
  const target = list.find((m) => m.personId === personId);
  if (!target) return no(PERSON_GONE);
  return target.role !== "admin" || otherAdmin(list, personId) ? { ok: true } : no(LAST_ADMIN);
}
