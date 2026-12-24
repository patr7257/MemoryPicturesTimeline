import { describe, expect, it } from "vitest";

import { PALETTE, textOn } from "./person-colors";
import { cleanInitials, COLOR_TAKEN, colorChoices, defaultInitials, INITIALS_LATER, planProfileSave, saveError } from "./profile";

const EMAIL = "someone@example.test";

describe("defaultInitials", () => {
  it("takes the first and the last name", () => {
    expect(defaultInitials("Alex Holm", EMAIL)).toBe("AH");
    expect(defaultInitials("  anna maria  østergård ", EMAIL)).toBe("AØ");
    expect(defaultInitials("åse", EMAIL)).toBe("Å");
    // An Å typed as A plus a ring.
    expect(defaultInitials("Åse".normalize("NFD"), EMAIL)).toBe("Å");
  });

  it("falls back to the email, then to a question mark", () => {
    expect(defaultInitials(" ", EMAIL)).toBe("S");
    expect(defaultInitials("(-)", EMAIL)).toBe("S");
    expect(defaultInitials("", "")).toBe("?");
  });
});

describe("cleanInitials", () => {
  it("accepts one to three letters or digits, Danish ones too", () => {
    expect(cleanInitials(" æøå ")).toEqual({ ok: true, value: "ÆØÅ" });
    expect(cleanInitials("p2")).toEqual({ ok: true, value: "P2" });
  });

  it("reads empty as none chosen", () => {
    expect(cleanInitials("  ")).toEqual({ ok: true, value: null });
    expect(cleanInitials(undefined)).toEqual({ ok: true, value: null });
  });

  it("refuses four, spaces, signs and letters that grow when capitalised", () => {
    for (const bad of ["ABCD", "A B", "A.", "<b>", String.fromCodePoint(0x1f600), "aaß"]) expect(cleanInitials(bad).ok).toBe(false);
  });
});

describe("planProfileSave", () => {
  const now = { email: EMAIL, person: { initials: null, color: "green" } };

  it("changes only what differs", () => {
    expect(planProfileSave({ name: " Alex Holm ", initials: "AH", color: "green" }, now)).toEqual({ ok: true, change: { name: "Alex Holm" } });
    expect(planProfileSave({ name: "Alex Holm", initials: "xl", color: "blue" }, now)).toEqual({
      ok: true,
      change: { name: "Alex Holm", initials: "XL", color: "blue" },
    });
  });

  it("removes chosen initials when they are emptied or match the name", () => {
    const chosen = { email: EMAIL, person: { initials: "XL", color: null } };
    for (const initials of ["", "ah"]) {
      expect(planProfileSave({ name: "Alex Holm", initials, color: null }, chosen)).toEqual({
        ok: true,
        change: { name: "Alex Holm", initials: null },
      });
    }
  });

  it("sets only the name of a login without a person", () => {
    expect(planProfileSave({ name: "Alex", initials: "ZZ", color: "blue" }, { email: EMAIL, person: null })).toEqual({
      ok: true,
      change: { name: "Alex" },
    });
  });

  it("refuses an empty or long name, bad initials and an unknown colour", () => {
    for (const bad of [null, {}, { name: " " }, { name: "x".repeat(61) }, { name: "A", initials: "ABCD" }, { name: "A", color: "#ff0000" }]) {
      expect(planProfileSave(bad, now).ok).toBe(false);
    }
  });
});

describe("saveError", () => {
  it("explains a colour taken at the same moment and a missing table, also when wrapped", () => {
    expect(saveError({ cause: { code: "23505" } })).toBe(COLOR_TAKEN);
    expect(saveError({ cause: { code: "42P01" } })).toBe(INITIALS_LATER);
    expect(saveError(new Error("secret detail"))).not.toContain("secret");
  });
});

describe("colorChoices", () => {
  const owners = [
    { id: "me", color: "green" },
    { id: "sister", color: "blue" },
    { id: "stranger", color: "rust" },
    { id: "none", color: null },
  ];
  const choices = colorChoices(owners, "me", [
    { id: "me", name: "Me" },
    { id: "sister", name: "Sister" },
  ]);
  const of = (key: string) => choices.find((c) => c.key === key);

  it("offers the whole palette and marks what others have", () => {
    expect(choices).toHaveLength(PALETTE.length);
    expect(choices.filter((c) => c.taken).map((c) => c.key).sort()).toEqual(["blue", "rust"]);
  });

  it("names the owner only when the viewer may see them", () => {
    expect(of("blue")?.takenBy).toBe("Sister");
    expect(of("rust")?.takenBy).toBeNull();
    expect(JSON.stringify(choices)).not.toContain("stranger");
  });
});

describe("textOn", () => {
  it("is white on dark colours and black on light ones", () => {
    expect(textOn("#a33200")).toBe("#ffffff");
    expect(textOn("#a4af0a")).toBe("#000000");
  });
});
