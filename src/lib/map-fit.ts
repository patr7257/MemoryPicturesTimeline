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

// MapLibre throws for a lower minimum zoom. A map that has no size yet, or is
// being taken off the page, would ask for one.
const LOWEST_ZOOM = -2;

// Zoom at which the flat world exactly spans the frame width (one world is
// 512px wide at zoom 0), so it can never shrink to a stamp in the middle.
export function flatMinZoom(width: number): number {
  return Math.max(LOWEST_ZOOM, Math.log2(Math.max(width, 1) / 512));
}

// Zoom at which the whole globe fits the frame height, with a little air.
export function globeFitZoom(height: number): number {
  return Math.max(LOWEST_ZOOM, Math.log2((Math.PI * Math.max(height, 1) * 0.84) / 512));
}

export function globeMinZoom(height: number): number {
  return Math.max(LOWEST_ZOOM, globeFitZoom(height) - 0.5);
}
