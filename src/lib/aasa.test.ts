import { describe, expect, it } from "vitest";

import { buildAasa, IOS_BUNDLE_ID } from "./aasa";

describe("buildAasa", () => {
  it("names the bundle id", () => {
    expect(IOS_BUNDLE_ID).toBe("dk.patrickrobel.memories");
  });

  it("builds webcredentials and applinks for a valid team id", () => {
    expect(buildAasa("ABCDE12345")).toEqual({
      webcredentials: { apps: ["ABCDE12345.dk.patrickrobel.memories"] },
      applinks: {
        details: [
          {
            appIDs: ["ABCDE12345.dk.patrickrobel.memories"],
            components: [{ "/": "/app/link" }, { "/": "/app/link/" }],
          },
        ],
      },
    });
  });

  it.each([undefined, "", "abcde12345", "ABCDE1234", "ABCDE123456", "ABCDE-2345"])(
    "returns null for %j",
    (teamId) => {
      expect(buildAasa(teamId)).toBeNull();
    },
  );
});
