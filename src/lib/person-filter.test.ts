import { describe, expect, it } from "vitest";

import {
  filterQuery,
  MAX_PEOPLE_FILTER,
  matchesPeople,
  parseFilterParams,
  parseMatch,
  parsePersonParam,
  resolveFilter,
  selectionLabel,
  togglePerson,
} from "./person-filter";

const A = "0b6f2ab8-6d5f-4ceb-a2f5-9f4f3f0b6a01";
const B = "0b6f2ab8-6d5f-4ceb-a2f5-9f4f3f0b6a02";
const C = "0b6f2ab8-6d5f-4ceb-a2f5-9f4f3f0b6a03";
const many = (n: number) => Array.from({ length: n }, (_, i) => `0b6f2ab8-6d5f-4ceb-a2f5-${String(i).padStart(12, "0")}`);

describe("parsePersonParam", () => {
  it("reads one, several or none", () => {
    expect(parsePersonParam(undefined)).toEqual([]);
    expect(parsePersonParam(A)).toEqual([A]);
    expect(parsePersonParam([B, A])).toEqual([B, A]);
  });
  it("drops values that are not uuids and repeats", () => {
    expect(parsePersonParam(["nope", A, "", "1; drop table"])).toEqual([A]);
    expect(parsePersonParam([A, A.toUpperCase(), ` ${A} `])).toEqual([A]);
  });
  it("stops at the cap", () => {
    expect(parsePersonParam(many(MAX_PEOPLE_FILTER + 3))).toHaveLength(MAX_PEOPLE_FILTER);
  });
});

describe("parseMatch", () => {
  it("is any unless all is asked for", () => {
    expect(parseMatch("all")).toBe("all");
    expect(parseMatch(["all", "any"])).toBe("all");
    for (const other of [undefined, null, "", "ALL", "x"]) expect(parseMatch(other)).toBe("any");
  });
});

describe("togglePerson", () => {
  it("adds, removes and respects the cap", () => {
    expect(togglePerson([A], B)).toEqual([A, B]);
    expect(togglePerson([A, B], A.toUpperCase())).toEqual([B]);
    const full = many(MAX_PEOPLE_FILTER);
    expect(togglePerson(full, A)).toEqual(full);
  });
});

describe("matchesPeople", () => {
  it("matches everything without a selection", () => {
    expect(matchesPeople([], [], "any")).toBe(true);
    expect(matchesPeople([], [A], "all")).toBe(true);
  });
  it("takes any of them, or only all of them together", () => {
    expect(matchesPeople([A, B], [B, C])).toBe(true);
    expect(matchesPeople([A, B], [C])).toBe(false);
    expect(matchesPeople([A, B], [B, C], "all")).toBe(false);
    expect(matchesPeople([A, B], [C, B, A], "all")).toBe(true);
  });
});

describe("resolveFilter", () => {
  const people = [
    { id: A, name: "Anna", color: null },
    { id: B, name: "Bo", color: null },
  ];
  it("keeps only people who can be picked", () => {
    const r = resolveFilter({ selection: { personIds: [C, B], match: "all" }, people });
    expect(r.selection).toEqual({ personIds: [B], match: "all" });
    expect(r.effective).toEqual([B]);
    expect(r.people).toEqual([
      { id: A, name: "Anna" },
      { id: B, name: "Bo" },
    ]);
  });
  it("is no filter when nobody valid is left", () => {
    expect(resolveFilter({ selection: { personIds: [C], match: "any" }, people }).effective).toBeNull();
  });
});

describe("the URL", () => {
  it("round trips a selection", () => {
    const selection = { personIds: [A, B], match: "all" as const };
    expect(parseFilterParams(filterQuery(selection))).toEqual({ selection, bare: false });
  });
  it("leaves match out when it says nothing", () => {
    expect(filterQuery({ personIds: [A], match: "all" })).toEqual({ person: [A] });
    expect(filterQuery({ personIds: [A, B], match: "any" })).toEqual({ person: [A, B] });
  });
  it("tells an empty selection from a bare URL", () => {
    expect(filterQuery({ personIds: [], match: "any" })).toEqual({});
    expect(filterQuery({ personIds: [], match: "any" }, { emptyAs: "none" })).toEqual({ pick: "none" });
    expect(parseFilterParams({}).bare).toBe(true);
    expect(parseFilterParams({ pick: "none" }).bare).toBe(false);
  });
});

describe("selectionLabel", () => {
  it("stays short", () => {
    expect(selectionLabel([], "Everyone")).toBe("Everyone");
    expect(selectionLabel(["Anna"], "")).toBe("Anna");
    expect(selectionLabel(["Anna", "Bo"], "")).toBe("Anna and Bo");
    expect(selectionLabel(["Anna", "Bo", "Carl"], "")).toBe("Anna and 2 more");
  });
});
