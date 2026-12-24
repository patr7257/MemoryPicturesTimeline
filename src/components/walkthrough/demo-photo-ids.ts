// The example photos in the walkthrough's pictures, one per drawing. Fill in ids
// from src/lib/demo when the photos are there ("demo-..."): they are then read
// from /demo-photos. Null, or a file that does not load, shows the drawing.
import type { SceneId } from "@/components/subscriptions/PlanArt";

export const DEMO_PHOTO_IDS: Record<SceneId, string | null> = {
  beach: null,
  mountains: null,
  islands: null,
};
