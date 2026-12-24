// The numbers behind a page turn. Pure and tested; book-engine.ts applies them.

// How many strips a bending page is cut into.
export const STRIPS = 6;

export const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

// Leaf i has the right page of spread i on its front and the left page of
// spread i + 1 on its back. The last leaf never turns.
export type Turn = {
  to: number;
  dir: 1 | -1;
  // Forward and backward use the same leaves, played the other way. A jump over
  // several pages looks like one turn: the front of one leaf and the back of
  // another move as one sheet, and what lies between stays out of sight.
  front: number;
  back: number;
  // The leather cover does not bend.
  bends: boolean;
};

export function planTurn(from: number, to: number): Turn {
  const low = Math.min(from, to);
  const high = Math.max(from, to);
  return { to, dir: to > from ? 1 : -1, front: low, back: high - 1, bends: low > 0 };
}

const inBook = (count: number) => (i: number) => i >= 0 && i < count;

// The leaves a turn shows: the sheet itself and what lies on both sides of it.
export function turnLeaves(turn: Turn, count: number): number[] {
  return [...new Set([turn.front - 1, turn.front, turn.back, turn.back + 1])].filter(inBook(count));
}

// The leaves kept in the page: enough to turn in either
// direction, and the next page ahead.
export function leafWindow(spread: number, count: number): number[] {
  return [-2, -1, 0, 1, 2].map((d) => spread + d).filter(inBook(count));
}

export type LeafPose = { angle: 0 | -180; z: number; visible: boolean };

// A leaf lying still. Its neighbours stay visible underneath, so they are
// already painted when the turn starts.
export function restPose(leaf: number, spread: number): LeafPose {
  const flipped = leaf < spread;
  const depth = flipped ? spread - 1 - leaf : leaf - spread;
  return { angle: flipped ? -180 : 0, z: -depth * 0.5, visible: depth <= 1 };
}

// Where the spine sits, in book units from the middle of the desk.
export function cameraX(spread: number, wide: boolean, width: number): number {
  return wide && spread > 0 ? 0 : -width / 2;
}

// Angles in degrees for a sheet that is p of the way over: the first strip
// stands at `root`, each next one adds `step`. The free edge runs ahead of the
// spine, which is what makes it look like paper.
export function bendAngles(p: number): { root: number; step: number } {
  const edge = -180 * (1 - Math.pow(1 - p, 1.55));
  const root = -180 * Math.pow(p, 1.55);
  return { root, step: (edge - root) / (STRIPS - 1) };
}

// Distance of the eye, in book units. The same number as `perspective` in
// passport.module.css.
export const EYE = 2100;

// Whether the eye sees the front of a flat piece that starts at (x, z) from the
// spine and is turned by `angle` degrees. eyeX is measured from the spine too.
// Browsers decide this without looking at where the piece is, which leaves holes
// in a bending page, so it is worked out here.
export function showsFront(angle: number, x: number, z: number, eyeX: number): boolean {
  const a = (angle * Math.PI) / 180;
  return Math.sin(a) * (eyeX - x) + Math.cos(a) * (EYE - z) > 0;
}

// The same for every strip of a bending page, each hanging on the one before.
export function stripFronts(p: number, stripWidth: number, eyeX: number): boolean[] {
  const { root, step } = bendAngles(p);
  let x = 0;
  let z = 0;
  return Array.from({ length: STRIPS }, (_, k) => {
    const angle = root + step * k;
    const front = showsFront(angle, x, z, eyeX);
    x += stripWidth * Math.cos((angle * Math.PI) / 180);
    z -= stripWidth * Math.sin((angle * Math.PI) / 180);
    return front;
  });
}

export function dragProgress(dx: number, dir: 1 | -1, width: number): number {
  return clamp01((-dir * dx) / width);
}

// Letting go: over the middle or with a flick it turns, else it falls back.
// Speed is in screen pixels per millisecond in the direction of the turn.
export function completesTurn(p: number, speed: number): boolean {
  return p > 0.38 || (speed > 0.35 && p > 0.04);
}
