// How far the map must pan so an opened popup is fully inside it.
export type Box = { left: number; top: number; right: number; bottom: number };

const MARGIN = 8;

function axis(from: number, to: number, min: number, max: number): number {
  // The start wins when the popup is larger than the map.
  if (from < min) return from - min;
  if (to > max) return Math.min(to - max, from - min);
  return 0;
}

// The offset for map.panBy (which moves the content the other way), or null
// when the popup already fits.
export function panToFit(popup: Box, map: Box): [number, number] | null {
  const x = axis(popup.left, popup.right, map.left + MARGIN, map.right - MARGIN);
  const y = axis(popup.top, popup.bottom, map.top + MARGIN, map.bottom - MARGIN);
  return x === 0 && y === 0 ? null : [x, y];
}
