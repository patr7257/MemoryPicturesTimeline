import { describe, expect, it } from "vitest";

import { audienceEmails, type PersonFacts, type Viewer } from "./access-policy";
import {
  buildTripSharing,
  decideNewShares,
  seenBy,
  sharePeople,
  shareWithAll,
  shareWithNobody,
  CANNOT_SHARE,
  SHARE_OUTSIDE,
  TAG_OUTSIDE,
  TRIP_NOT_FOUND,
  cleanIdList,
  decideShares,
  decideTags,
  NEEDS_SOMEONE,
  defaultFamilySelection,
  initialTagged,
  needsSomeone,
  soleTripsNote,
  tagsByTrip,
  tripsOnlyTagging,
  outsideFamilies,
  toggleFamily,
  groupState,
  mergeByName,
  shareTargetsFrom,
} from "./share-rules";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const FAM_A = id(901);
const FAM_B = id(902);
const ME = id(1); // in A
const SIS = id(2); // in A
const COUSIN = id(3); // in B
const LONER = id(4); // in no family

const facts = (...list: PersonFacts[]) => new Map(list.map((f) => [f.id, f]));
const ALL = facts(
  { id: ME, familyIds: [FAM_A] },
  { id: SIS, familyIds: [FAM_A] },
  { id: COUSIN, familyIds: [FAM_B] },
  { id: LONER, familyIds: [] },
);

const member: Viewer = {
  userId: "u-me",
  email: "me@example.com",
  name: "Me",
  role: "member",
  personId: ME,
  familyIds: [FAM_A],
};
const admin: Viewer = { ...member, userId: "u-admin", role: "super_admin", personId: null, familyIds: [] };
const loner: Viewer = { ...member, userId: "u-loner", personId: LONER, familyIds: [] };

// The people of the vacation's home family.
const HOLM = [ME, SIS];

const mine = { createdBy: "u-me", personIds: [] as string[] };

describe("cleanIdList", () => {
  it("dedupes uuids", () => {
    expect(cleanIdList([SIS, SIS, ME])).toEqual([SIS, ME]);
  });
  it("refuses a non uuid or a non array", () => {
    expect(cleanIdList([SIS, "1; drop table"])).toBeNull();
    expect(cleanIdList("x")).toBeNull();
    expect(cleanIdList(undefined)).toBeNull();
  });
});

describe("decideShares", () => {
  it("an invisible vacation gets the generic refusal before anything else", () => {
    expect(decideShares(member, { trip: null, current: [], ticked: ["junk"], facts: ALL, family: HOLM })).toEqual({
      ok: false,
      error: TRIP_NOT_FOUND,
    });
  });

  it("someone it was only shared with cannot share it on", () => {
    const trip = { createdBy: "u-other", personIds: [COUSIN] };
    expect(decideShares(member, { trip, current: [ME], ticked: [SIS], facts: ALL, family: HOLM })).toEqual({
      ok: false,
      error: CANNOT_SHARE,
    });
  });

  it("a tagged person may share with their own family", () => {
    const trip = { createdBy: "u-other", personIds: [ME] };
    expect(decideShares(member, { trip, current: [], ticked: [SIS], facts: ALL, family: HOLM })).toEqual({
      ok: true,
      add: [SIS],
      remove: [],
    });
  });

  it("refuses a person in another family, even for the creator", () => {
    expect(decideShares(member, { trip: mine, current: [], ticked: [SIS, COUSIN], facts: ALL, family: HOLM })).toEqual({
      ok: false,
      error: SHARE_OUTSIDE,
    });
  });

  it("refuses an unknown id and a malformed id", () => {
    expect(decideShares(member, { trip: mine, current: [], ticked: [id(77)], facts: ALL, family: HOLM })).toEqual({
      ok: false,
      error: SHARE_OUTSIDE,
    });
    expect(decideShares(member, { trip: mine, current: [], ticked: ["nope"], facts: ALL, family: HOLM })).toEqual({
      ok: false,
      error: SHARE_OUTSIDE,
    });
  });

  it("refuses sharing with the viewer's own person", () => {
    expect(decideShares(member, { trip: mine, current: [], ticked: [ME], facts: ALL, family: HOLM })).toEqual({
      ok: false,
      error: SHARE_OUTSIDE,
    });
  });

  it("never removes a share another family made, ticked or not", () => {
    const trip = { createdBy: "u-other", personIds: [ME, COUSIN] };
    expect(decideShares(member, { trip, current: [COUSIN, SIS], ticked: [], facts: ALL, family: HOLM })).toEqual({
      ok: true,
      add: [],
      remove: [SIS],
    });
    expect(decideShares(member, { trip, current: [COUSIN], ticked: [COUSIN], facts: ALL, family: HOLM })).toEqual({
      ok: true,
      add: [],
      remove: [],
    });
  });

  it("a super admin too shares only within the vacation's family", () => {
    const trip = { createdBy: "u-x", personIds: [] };
    const base = { trip, current: [], facts: ALL, family: HOLM };
    expect(decideShares(admin, { ...base, ticked: [ME, SIS] })).toEqual({ ok: true, add: [ME, SIS], remove: [] });
    for (const id of [COUSIN, LONER]) {
      expect(decideShares(admin, { ...base, ticked: [SIS, id] })).toEqual({ ok: false, error: SHARE_OUTSIDE });
    }
  });

  it("someone in two families shares with the people of the vacation's one only", () => {
    const both: Viewer = { ...member, familyIds: [FAM_A, FAM_B] };
    const base = { trip: mine, current: [], facts: ALL };
    expect(decideShares(both, { ...base, ticked: [COUSIN], family: HOLM })).toEqual({ ok: false, error: SHARE_OUTSIDE });
    expect(decideShares(both, { ...base, ticked: [COUSIN], family: [ME, COUSIN] }).ok).toBe(true);
    expect(decideShares(both, { ...base, ticked: [SIS], family: [ME, COUSIN] })).toEqual({ ok: false, error: SHARE_OUTSIDE });
  });

  it("someone outside the vacation's family can add nobody", () => {
    expect(decideShares(member, { trip: mine, current: [], ticked: [SIS], facts: ALL, family: [] })).toEqual({
      ok: false,
      error: SHARE_OUTSIDE,
    });
  });
});

describe("decideNewShares", () => {
  const base = { family: [ME, SIS], facts: ALL };

  it("nothing picked: everyone in the home family but the creator's own person", () => {
    for (const picked of [undefined, null]) {
      expect(decideNewShares(member, { ...base, picked })).toEqual({ ok: true, personIds: [SIS] });
    }
  });
  it("keeps what was picked, also nobody", () => {
    expect(decideNewShares(member, { ...base, picked: [SIS, SIS] })).toEqual({ ok: true, personIds: [SIS] });
    expect(decideNewShares(member, { ...base, picked: [] })).toEqual({ ok: true, personIds: [] });
  });
  it("refuses a tampered id: another family, an unknown person, no uuid, no list", () => {
    for (const picked of [[COUSIN], [SIS, id(77)], ["nope"], "everyone"]) {
      expect(decideNewShares(member, { ...base, picked })).toEqual({ ok: false, error: SHARE_OUTSIDE });
    }
  });
  it("refuses people of the creator's other family", () => {
    const both: Viewer = { ...member, familyIds: [FAM_A, FAM_B] };
    expect(decideNewShares(both, { ...base, picked: [COUSIN] })).toEqual({ ok: false, error: SHARE_OUTSIDE });
  });
  it("a super admin is held to the home family as well", () => {
    expect(decideNewShares(admin, { ...base, picked: undefined })).toEqual({ ok: true, personIds: [ME, SIS] });
    expect(decideNewShares(admin, { ...base, picked: [COUSIN] })).toEqual({ ok: false, error: SHARE_OUTSIDE });
  });
  it("reaches the people it was shared with, and no super admin of a family that runs itself", () => {
    const shares = decideNewShares(member, { ...base, picked: undefined });
    const members = [
      { email: "me@example.com", role: "member", personId: ME },
      { email: "sis@example.com", role: "member", personId: SIS },
      { email: "cousin@example.com", role: "member", personId: COUSIN },
      { email: "boss@example.com", role: "super_admin", personId: LONER },
    ];
    const trip = { personIds: [ME], sharedPersonIds: shares.ok ? shares.personIds : [], selfRun: true };
    expect(audienceEmails({ trip, members, env: { SUPER_ADMIN_EMAILS: "env@example.com" } })).toEqual(
      new Set(["me@example.com", "sis@example.com"]),
    );
  });
});

describe("buildTripSharing", () => {
  const BRO = id(5); // in A
  const facts5 = facts(...ALL.values(), { id: BRO, familyIds: [FAM_A] });
  const person = (pid: string, name: string) => ({ id: pid, name });
  const everyone = [person(ME, "Me"), person(SIS, "Sis"), person(BRO, "Bro"), person(COUSIN, "Cousin")];
  const holm = { name: "The Holm family", memberIds: [ME, SIS, BRO] };
  const base = { family: holm, facts: facts5, tagged: [SIS], creatorId: ME, shares: [] as string[] };
  // What getVisiblePeople gives a member of family A.
  const visible = everyone.slice(0, 3);

  it("a super admin gets the home family's people, not everyone in the app", () => {
    const out = buildTripSharing(admin, { ...base, visible: everyone });
    expect(out.people.map((p) => p.id)).toEqual([ME, SIS, BRO]);
    expect(out.outside).toEqual([]);
  });
  it("says why someone sees it without a share", () => {
    expect(buildTripSharing(member, { ...base, visible }).people.map((p) => p.sees)).toEqual(["you", "there", null]);
    expect(buildTripSharing(admin, { ...base, visible: everyone }).people.map((p) => p.sees)).toEqual(["added", "there", null]);
  });
  it("lists a share outside the family apart, for someone who may see that person", () => {
    const out = buildTripSharing(admin, { ...base, visible: everyone, shares: [BRO, COUSIN] });
    expect(out.outside).toEqual([person(COUSIN, "Cousin")]);
    expect(out.sharedIds).toEqual([BRO, COUSIN]);
    expect(out.summary).toBe("Seen by everyone in the Holm family and 1 other");
  });
  it("never lists or counts one the viewer may not see", () => {
    const out = buildTripSharing(member, { ...base, visible, shares: [COUSIN] });
    expect(out.outside).toEqual([]);
    expect(out.sharedIds).toEqual([]);
    expect(out.summary).toBe("Seen by 2 people");
  });
  it("offers nobody to someone who has no part in the home family", () => {
    const out = buildTripSharing(member, { ...base, family: null, visible, creatorId: null, tagged: [ME, COUSIN] });
    expect(out.people).toEqual([]);
    expect(out.family).toBeNull();
    expect(out.summary).toBe("Seen by 2 people");
  });
});

describe("seenBy", () => {
  const holm = { name: "Holm", memberIds: ["a", "b"] };
  it("names the family only when everyone in it sees it", () => {
    expect(seenBy(new Set(["a", "b"]), holm)).toBe("Seen by everyone in the Holm family");
    expect(seenBy(new Set(["a", "b", "x", "y"]), holm)).toBe("Seen by everyone in the Holm family and 2 others");
    expect(seenBy(new Set(["a", "x"]), holm)).toBe("Seen by 2 people");
    expect(seenBy(new Set(["a"]), null)).toBe("Seen by 1 person");
  });
});

describe("Everyone and Nobody", () => {
  const rows = sharePeople(
    [{ id: "me", name: "Me" }, { id: "a", name: "A" }, { id: "b", name: "B" }],
    { selfId: "me", tagged: ["me", "a"], creatorId: null },
  );
  it("Everyone never sends the viewer's own person, which the server refuses", () => {
    expect(shareWithAll(["x"], rows)).toEqual(["x", "a", "b"]);
  });
  it("Nobody leaves shares outside the family alone", () => {
    expect(shareWithNobody(["x", "a", "b"], rows)).toEqual(["x"]);
  });
});

describe("shareTargetsFrom", () => {
  const visible = [{ id: ME }, { id: SIS }, { id: COUSIN }, { id: LONER }];
  it("a member: own family without themselves", () => {
    expect(shareTargetsFrom(member, visible, ALL).map((p) => p.id)).toEqual([SIS]);
  });
  it("a person in no family has nobody", () => {
    expect(shareTargetsFrom(loner, visible, ALL)).toEqual([]);
  });
  it("a super admin: everyone known", () => {
    expect(shareTargetsFrom(admin, visible, ALL).map((p) => p.id)).toEqual([ME, SIS, COUSIN, LONER]);
  });
  it("a person without facts is no target", () => {
    expect(shareTargetsFrom(admin, [{ id: id(55) }], ALL)).toEqual([]);
  });
});

describe("decideTags", () => {
  it("a member tags people in their families", () => {
    expect(decideTags(member, { current: [], next: [ME, SIS, SIS], facts: ALL })).toEqual({
      ok: true,
      next: [ME, SIS],
    });
  });
  it("refuses a new tag outside their families", () => {
    expect(decideTags(member, { current: [], next: [ME, COUSIN], facts: ALL })).toEqual({
      ok: false,
      error: TAG_OUTSIDE,
    });
  });
  it("keeps a person already tagged, and allows removing them", () => {
    expect(decideTags(member, { current: [COUSIN], next: [COUSIN, SIS], facts: ALL })).toEqual({
      ok: true,
      next: [COUSIN, SIS],
    });
    expect(decideTags(member, { current: [COUSIN, SIS], next: [SIS], facts: ALL })).toEqual({
      ok: true,
      next: [SIS],
    });
  });
  it("refuses an unknown id and a malformed one", () => {
    expect(decideTags(member, { current: [], next: [id(99)], facts: ALL })).toEqual({ ok: false, error: TAG_OUTSIDE });
    expect(decideTags(member, { current: [], next: ["x"], facts: ALL })).toEqual({ ok: false, error: TAG_OUTSIDE });
  });
  it("refuses an empty list: a vacation keeps at least one person", () => {
    expect(decideTags(member, { current: [], next: [], facts: ALL })).toEqual({ ok: false, error: NEEDS_SOMEONE });
    expect(decideTags(member, { current: [SIS], next: [], facts: ALL })).toEqual({ ok: false, error: NEEDS_SOMEONE });
  });
  it("a person in no family can tag only themselves", () => {
    expect(decideTags(loner, { current: [], next: [LONER], facts: ALL }).ok).toBe(true);
    expect(decideTags(loner, { current: [], next: [SIS], facts: ALL }).ok).toBe(false);
  });
  it("a super admin tags anyone", () => {
    expect(decideTags(admin, { current: [], next: [SIS, COUSIN, LONER], facts: ALL }).ok).toBe(true);
  });
});

describe("groupState", () => {
  const ids = ["a", "b"];
  it("none, some and all ticked", () => {
    expect(groupState(ids, [])).toBe("none");
    expect(groupState(ids, ["b", "x"])).toBe("some");
    expect(groupState(ids, ["a", "b", "x"])).toBe("all");
  });
});

describe("toggleFamily", () => {
  it("turns every person of an off family on, without duplicates", () => {
    expect(toggleFamily(["x", "a"], ["a", "b", "c"])).toEqual(["x", "a", "b", "c"]);
  });
  it("a mixed family goes to all on", () => {
    expect(groupState(["a", "b"], toggleFamily(["a"], ["a", "b"]))).toBe("all");
  });
  it("a fully on family goes off, including a person shared with another family", () => {
    const next = toggleFamily(["a", "b", "x"], ["a", "b"]);
    expect(next).toEqual(["x"]);
    // "b" also lives in a second family: that one drops to some or none too
    expect(groupState(["b", "y"], toggleFamily(["b", "y", "a"], ["a", "b"]))).toBe("some");
  });
});

describe("defaultFamilySelection", () => {
  const fam = (fid: string, name: string, memberIds: string[]) => ({ id: fid, name, memberIds });
  it("one family: all its allowed people", () => {
    expect(defaultFamilySelection([fam(FAM_A, "A", ["a", "b", "z"])], ["a", "b"])).toEqual(["a", "b"]);
  });
  it("two families: nothing", () => {
    expect(defaultFamilySelection([fam(FAM_A, "A", ["a"]), fam(FAM_B, "B", ["b"])], ["a", "b"])).toEqual([]);
  });
  it("no families: nothing", () => {
    expect(defaultFamilySelection([], ["a"])).toEqual([]);
  });
});

describe("needsSomeone", () => {
  it("is true for an empty list and false with anyone in it", () => {
    expect(needsSomeone([])).toBe(true);
    expect(needsSomeone(["a"])).toBe(false);
  });
});

describe("tripsOnlyTagging", () => {
  it("returns a vacation tagged only with this person", () => {
    expect(tripsOnlyTagging("p", [{ tripId: "t1", personIds: ["p"] }])).toEqual(["t1"]);
  });
  it("skips a vacation tagged with this person and someone else", () => {
    expect(tripsOnlyTagging("p", [{ tripId: "t1", personIds: ["p", "q"] }])).toEqual([]);
  });
  it("skips a vacation that does not tag this person", () => {
    expect(tripsOnlyTagging("p", [{ tripId: "t1", personIds: ["q"] }])).toEqual([]);
  });
  it("counts a person listed twice as one", () => {
    expect(
      tripsOnlyTagging("p", [
        { tripId: "t1", personIds: ["p", "p"] },
        { tripId: "t2", personIds: ["q", "p"] },
      ]),
    ).toEqual(["t1"]);
  });
});

describe("tagsByTrip", () => {
  it("groups tag rows per vacation, in first-seen order", () => {
    expect(
      tagsByTrip([
        { tripId: "t1", personId: "a" },
        { tripId: "t2", personId: "b" },
        { tripId: "t1", personId: "c" },
      ]),
    ).toEqual([
      { tripId: "t1", personIds: ["a", "c"] },
      { tripId: "t2", personIds: ["b"] },
    ]);
  });
});

describe("soleTripsNote", () => {
  it("says nothing when no vacation goes", () => {
    expect(soleTripsNote("Patrick", 0, 0)).toBe("");
  });
  it("counts vacations and photos", () => {
    expect(soleTripsNote("Patrick", 4, 40)).toBe(
      "This also deletes 4 vacations where Patrick is the only person, with their 40 photos.",
    );
  });
  it("uses the singular for one", () => {
    expect(soleTripsNote("Anna", 1, 1)).toBe(
      "This also deletes 1 vacation where Anna is the only person, with its 1 photo.",
    );
  });
  it("leaves the photos out when there are none", () => {
    expect(soleTripsNote("Anna", 2, 0)).toBe("This also deletes 2 vacations where Anna is the only person.");
  });
});

describe("initialTagged", () => {
  const fam = (fid: string, name: string, memberIds: string[]) => ({ id: fid, name, memberIds });
  it("one family: the whole family", () => {
    expect(initialTagged([fam(FAM_A, "A", ["a", "b", "z"])], ["a", "b", "me"], "me")).toEqual(["a", "b"]);
  });
  it("several families: only the viewer's own person", () => {
    expect(initialTagged([fam(FAM_A, "A", ["a"]), fam(FAM_B, "B", ["b"])], ["a", "b", "me"], "me")).toEqual(["me"]);
  });
  it("several families and no own person: nobody", () => {
    expect(initialTagged([fam(FAM_A, "A", ["a"]), fam(FAM_B, "B", ["b"])], ["a", "b"], null)).toEqual([]);
  });
  it("no families: the viewer's own person", () => {
    expect(initialTagged([], ["a", "me"], "me")).toEqual(["me"]);
  });
  it("the own person only when it is among the allowed ids", () => {
    expect(initialTagged([fam(FAM_A, "A", ["a"]), fam(FAM_B, "B", ["b"])], ["a", "b"], "me")).toEqual([]);
    expect(initialTagged([], ["a"], "me")).toEqual([]);
  });
});

describe("outsideFamilies", () => {
  it("keeps only ids that are in none of the families", () => {
    const fams = [{ memberIds: ["a"] }, { memberIds: ["b"] }];
    expect(outsideFamilies(["a", "x", "b", "y"], fams)).toEqual(["x", "y"]);
    expect(outsideFamilies(["a"], [])).toEqual(["a"]);
  });
});

describe("mergeByName", () => {
  it("adds the already tagged once and sorts by name", () => {
    const a = [{ id: SIS, name: "Sis" }, { id: ME, name: "Anna" }];
    const b = [{ id: COUSIN, name: "Bo" }, { id: SIS, name: "Sis" }];
    expect(mergeByName(a, b).map((p) => p.name)).toEqual(["Anna", "Bo", "Sis"]);
  });
});
