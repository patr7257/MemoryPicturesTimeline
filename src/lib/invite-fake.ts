// A stand-in for the database behind invitations, for the tests only.
import type { InviteDb, InvitedMember } from "./invite";

export function fakeInviteDb() {
  const rows = new Map<string, string>();
  const people = new Map<string, InvitedMember>();
  const db: InviteDb = {
    read: async (id) => rows.get(id) ?? null,
    write: async (id, value, previous) => {
      if ((rows.get(id) ?? null) !== previous) return false;
      rows.set(id, value);
      return true;
    },
    member: async (id) => people.get(id) ?? null,
  };
  return { db, rows, people };
}
