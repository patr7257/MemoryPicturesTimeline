// Where the globe on the page stands right now, so the flight can start from the
// very same picture. The globe scene fills it in; no three.js here.
export type GlobeView = {
  lat: number;
  lng: number;
  // Distance of the camera from the earth's middle, in earth radii.
  dist: number;
  // Tangent of half the vertical field of view.
  tan: number;
  // The canvas in the window, in CSS pixels.
  box: { left: number; top: number; width: number; height: number };
  // Of the corners of that box, in pixels.
  round: number;
};

let source: (() => GlobeView) | null = null;

export function shareGlobeView(read: () => GlobeView): () => void {
  source = read;
  return () => {
    if (source === read) source = null;
  };
}

// Null without a globe, or when it is scrolled out of sight.
export function globeView(): GlobeView | null {
  const view = source?.() ?? null;
  if (!view) return null;
  const { top, height, width } = view.box;
  return width > 0 && top + height > 40 && top < window.innerHeight - 40 ? view : null;
}
