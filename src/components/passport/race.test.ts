import { describe, expect, it } from "vitest";

import { fixtureView } from "./fixture";
import { race, raceSummary, travellerOfTheWeek } from "./race";

const { ranking } = fixtureView(6);
const names = (mode: "all" | "week") => race(ranking, mode).map((r) => r.row.name.split(" ")[0]);

describe("race", () => {
  it("orders by the chosen score, then by the total", () => {
    expect(names("all")).toEqual(["Inger", "Maja", "Søren", "Freja", "Emil"]);
    expect(names("week")).toEqual(["Søren", "Maja", "Freja", "Inger", "Emil"]);
  });

  it("gives equal scores the same place", () => {
    expect(race(ranking, "week").map((r) => r.place)).toEqual([1, 2, 3, 4, 4]);
  });

  it("measures the road by the leader and survives a week of nothing", () => {
    expect(race(ranking, "all")[0].share).toBe(1);
    const quiet = ranking.map((r) => ({ ...r, weekXp: 0 }));
    expect(race(quiet, "week").every((r) => r.share === 0)).toBe(true);
    expect(race([], "all")).toEqual([]);
  });

  it("names a traveller of the week only when someone earned something", () => {
    expect(travellerOfTheWeek(ranking)?.name).toBe("Søren Kjærgård-Østergaard");
    expect(travellerOfTheWeek(ranking.map((r) => ({ ...r, weekXp: 0 })))).toBeNull();
    expect(travellerOfTheWeek([])).toBeNull();
  });

  it("tells the viewer who is next", () => {
    expect(raceSummary(race(ranking, "all"))).toBe(
      "2,780 XP behind Inger, 1,130 XP ahead of Søren Kjærgård-Østergaard.",
    );
    expect(raceSummary(race(ranking.slice(1, 2), "all"))).toBeNull();
    expect(raceSummary(race(ranking.filter((r) => !r.isViewer), "all"))).toBeNull();
    const level = ranking.map((r) => ({ ...r, xp: 10 })).slice(0, 2);
    expect(raceSummary(race(level, "all"))).toBe("Level with Inger.");
  });
});
