// The photos of the walkthrough: the example family's own (src/lib/demo/data.ts),
// with the place, date and words that belong to each. They are copied here, so the
// walkthrough does not carry the whole example; the test compares every one of them.
import type { SceneId } from "@/components/subscriptions/PlanArt";

export type WalkPhoto = {
  id: string;
  place: string;
  // Drawn instead when the file does not load.
  drawing: SceneId;
};

const photo = (name: string, place: string, drawing: SceneId): WalkPhoto => ({ id: `demo-photo-${name}`, place, drawing });

const ROWING_BOAT = photo("sweden-2021-f1", "Småland", "mountains");
const DUNE = photo("skagen-2026-f2", "Skagen", "beach");

// Newest first, as the timeline has them.
export const TIMELINE = [
  { photo: photo("croatia-2025-f2", "Rovinj", "islands"), year: "2025" },
  { photo: photo("skagen-2024-f2", "Skagen", "beach"), year: "2024" },
  { photo: photo("dolomites-2024-f1", "Seceda", "mountains"), year: "2024" },
];

export const ON_THE_GLOBE = { photo: photo("crete-2014-f1", "Crete", "islands"), year: "2014" };

export const POSTCARD = {
  photo: ROWING_BOAT,
  // Lies under the card: the same vacation.
  under: photo("sweden-2021-f2", "Småland", "mountains"),
  note: "They came back three hours later with no fish and very happy.",
  writer: "Maja",
  address: ["Växjö", "Sweden", "28 June 2021"],
};

export const SLIDES = [
  { photo: photo("tyrol-2018-f1", "Achensee", "mountains"), caption: "Emil walked it all. Almost." },
  { photo: DUNE, caption: "Same time next year." },
];

export const LAST_PRINTS = [
  photo("lofoten-2010-f1", "Lofoten", "mountains"),
  photo("rome-2008-f1", "Rome", "islands"),
  photo("usa-2023-f1", "Grand Canyon", "beach"),
];
