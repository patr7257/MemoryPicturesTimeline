// Touch rules for the photo viewer: when a finger movement means "next photo".
// A pinch, or a pan around a zoomed-in photo, never does.

export type TouchPoint = { x: number; y: number };

const SWIPE_MIN = 60;

export function isZoomed(scale: number | undefined): boolean {
  return (scale ?? 1) > 1.01;
}

// +1 for the next photo, -1 for the previous one, 0 for anything else.
export function swipeStep(start: TouchPoint, end: TouchPoint, scale: number | undefined): -1 | 0 | 1 {
  if (isZoomed(scale)) return 0;
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  if (Math.abs(dx) < SWIPE_MIN || Math.abs(dx) <= Math.abs(dy) * 1.5) return 0;
  return dx < 0 ? 1 : -1;
}
