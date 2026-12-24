// Rules for the photo viewer: when a finger movement means "next photo" (a pinch,
// or a pan around a zoomed-in photo, never does), and when a click on the back of
// the postcard turns it over.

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

// What a click on the back of the postcard is meant for, instead of the card.
export const CARD_CONTROLS = "a, button, input, textarea, select, label, [role=button], [contenteditable]";

const CLICK_SLOP = 6;

export type CardClick = {
  // Where the press began. Null when that was not on the card, or in the middle of
  // something else: an open editor or dialog, or a second finger.
  press: TouchPoint | null;
  at: TouchPoint;
  onControl: boolean;
  // An editor or a question is open on the card.
  busy: boolean;
  // Text is selected.
  selecting: boolean;
  // 2 for the second click of a double click, whose first one turned the card here.
  clicks: number;
};

export function turnsCard({ press, at, onControl, busy, selecting, clicks }: CardClick): boolean {
  if (!press || onControl || busy || selecting || clicks > 1) return false;
  return Math.hypot(at.x - press.x, at.y - press.y) <= CLICK_SLOP;
}
