// The rules of a scroll strip (the globe's sideways chip row, "x", or the
// vertical year rail, "y"): who gets a mouse wheel or trackpad event that lands
// on it, when a press is a drag, and where a sideways strip comes to rest. Pure,
// so it is unit tested; use-scroll-area.ts applies the answers.
//
// A wheel gesture belongs to whatever it started over. One that started
// outside the strip (the previous wheel event, anywhere on the page, came
// less than WHEEL_GESTURE_GAP_MS ago and this strip did not handle it) keeps
// scrolling the page while the pointer passes over the strip.

export type WheelAxis = "x" | "y";

export type WheelInput = {
  axis: WheelAxis;
  deltaX: number;
  deltaY: number;
  shiftKey: boolean;
  ctrlKey: boolean;
  // Milliseconds since the previous wheel event anywhere; Infinity if none.
  sincePrevious: number;
  // Whether this strip handled that previous event.
  previousWasMine: boolean;
  // Whether the strip can still scroll towards its start or its end.
  canScrollBack: boolean;
  canScrollForward: boolean;
};

// "pass": leave the event alone, the page scrolls (not this strip's gesture).
// "native": leave the event alone, the browser scrolls the strip (its gesture).
// "strip": prevent the default and scroll the strip by the vertical delta.
// "page": prevent the default and scroll the page by the vertical delta.
export type WheelAction = "pass" | "native" | "strip" | "page";

export const WHEEL_GESTURE_GAP_MS = 250;

export function wheelAction(input: WheelInput): WheelAction {
  const { axis, deltaX, deltaY, shiftKey, ctrlKey } = input;
  if (ctrlKey) return "pass"; // zoom
  const vertical = Math.abs(deltaY) > Math.abs(deltaX);
  const startedElsewhere = input.sincePrevious < WHEEL_GESTURE_GAP_MS && !input.previousWasMine;
  const canScroll = deltaY < 0 ? input.canScrollBack : input.canScrollForward;

  if (axis === "x") {
    if (!vertical) return "native"; // sideways wheels scroll the row natively
    if (startedElsewhere && !shiftKey) return "pass";
    return canScroll ? "strip" : "pass"; // at either end the wheel goes back to the page
  }

  if (!vertical) return "pass";
  if (!startedElsewhere) return "native"; // scrolls the rail, chains to the page at its ends
  return canScroll ? "page" : "pass";
}

const DRAG_PX = 5;

// A press that moved this far is a drag: it never opens what it started on.
export const isDrag = (moved: number): boolean => Math.abs(moved) >= DRAG_PX;

export type Strip = {
  // How far it is scrolled, how much of it shows and how far it can scroll.
  pos: number;
  size: number;
  max: number;
  // The cards from left to right, measured from the first one's left edge.
  cards: readonly { start: number; end: number }[];
};

// Where an arrow takes the strip: about one visible width, with a whole card at
// the left edge. Only the far end may cut one there, for the last card to fit.
export function pageStop({ pos, size, max, cards }: Strip, dir: 1 | -1): number {
  if (dir === 1) {
    const cut = cards.find((c) => c.end > pos + size + 1);
    if (!cut) return max;
    // A card wider than the strip is stepped over.
    const next = cut.start > pos + 1 ? cut : cards.find((c) => c.start > pos + 1);
    return Math.min(next?.start ?? max, max);
  }
  // The card before the left edge, or cut by it, becomes the last one that shows.
  const before = cards.findLast((c) => c.start < pos - 1);
  if (!before) return 0;
  const first = cards.find((c) => c.start >= before.end - size - 1);
  return Math.min(first?.start ?? before.start, before.start);
}

const GLIDE_MS = 180;

// Where a dragged strip comes to rest: it glides on with the speed it was let go
// with (px per ms) to the nearest card.
export function restStop({ pos, max, cards }: Strip, speed: number): number {
  const aim = Math.min(max, Math.max(0, pos + speed * GLIDE_MS));
  return [...cards.map((c) => c.start).filter((s) => s < max), max].reduce((best, stop) =>
    Math.abs(stop - aim) < Math.abs(best - aim) ? stop : best,
  );
}

export type DragSample = { time: number; pos: number };

const SPEED_WINDOW_MS = 100;
const HELD_STILL_MS = 60;

// How fast the strip moved when it was let go; 0 when it was held still first.
export function releaseSpeed(samples: readonly DragSample[], now: number): number {
  const last = samples.at(-1);
  if (!last || now - last.time > HELD_STILL_MS) return 0;
  const first = samples.find((s) => last.time - s.time <= SPEED_WINDOW_MS) ?? last;
  return last.time > first.time ? (last.pos - first.pos) / (last.time - first.time) : 0;
}
