// A long twin-engined airliner, built from curves: no airline, no logo, nothing
// to download. One plane length is 1: nose at z 0.5, tail at -0.5, y up. x points
// to the left wing (forward and up fix the hand).
import * as THREE from "three";

// Which paint a part gets in PLANE_FRAGMENT.
const PART = { body: 0, wing: 1, tail: 2, metal: 3, dark: 4, hot: 5 } as const;

export const BODY_RADIUS = 0.047;
const HALF_SPAN = 0.485;
export const ENGINE = { side: 0.158, up: -0.052, front: 0.135, length: 0.098, radius: 0.0305 } as const;

class Builder {
  position: number[] = [];
  normal: number[] = [];
  uv: number[] = [];
  part: number[] = [];
  flex: number[] = [];
  index: number[] = [];

  // A net of rows and columns of points, joined to a smooth skin. `wrap`: the
  // last column lies on the first, so their light must match.
  net(rows: { p: THREE.Vector3; uv: [number, number]; flex?: number }[][], part: number, flip: boolean, wrap: boolean) {
    const start = this.position.length / 3;
    const cols = rows[0].length;
    const at = (r: number, c: number) => rows[r][c].p;
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    for (let r = 0; r < rows.length; r++) {
      for (let c = 0; c < cols; c++) {
        const { p, uv, flex = 0 } = rows[r][c];
        const before = c > 0 ? at(r, c - 1) : wrap ? at(r, cols - 2) : p;
        const after = c < cols - 1 ? at(r, c + 1) : wrap ? at(r, 1) : p;
        a.copy(after).sub(before);
        b.copy(at(Math.min(rows.length - 1, r + 1), c)).sub(at(Math.max(0, r - 1), c));
        a.cross(b);
        if (a.lengthSq() < 1e-16) a.set(0, 0, r === 0 ? 1 : -1).multiplyScalar(flip ? -1 : 1);
        a.normalize().multiplyScalar(flip ? -1 : 1);
        this.position.push(p.x, p.y, p.z);
        this.normal.push(a.x, a.y, a.z);
        this.uv.push(uv[0], uv[1]);
        this.part.push(part);
        this.flex.push(flex);
        if (r === 0 || c === 0) continue;
        const i = start + r * cols + c;
        this.index.push(i - cols - 1, i - 1, i, i - cols - 1, i, i - cols);
      }
    }
  }
}

const curve = (stops: readonly (readonly [number, number])[], x: number): number => {
  if (x <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) {
    const [x1, y1] = stops[i];
    if (x > x1) continue;
    const [x0, y0] = stops[i - 1];
    return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return stops[stops.length - 1][1];
};

function body(b: Builder) {
  const rows = [];
  const N = 72;
  for (let i = 0; i <= N; i++) {
    // Closer together at the nose, where it is round.
    const s = i / N;
    const z = 0.5 - (s < 0.3 ? 0.15 * Math.pow(s / 0.3, 1.9) : 0.15 + ((s - 0.3) / 0.7) * 0.85);
    let r = BODY_RADIUS;
    let y = 0;
    const nose = (0.5 - z) / 0.13;
    if (nose < 1) {
      r *= Math.pow(Math.max(0, 1 - Math.pow(1 - nose, 2.1)), 0.6);
      y = -0.0125 * Math.pow(1 - nose, 1.7);
    }
    const tail = (-0.17 - z) / 0.33;
    if (tail > 0) {
      r *= 1 - 0.93 * Math.pow(tail, 1.75);
      y = 0.031 * Math.pow(tail, 1.7);
    }
    const row = [];
    for (let k = 0; k <= 40; k++) {
      const a = (k / 40) * Math.PI * 2;
      row.push({ p: new THREE.Vector3(Math.sin(a) * r, y + Math.cos(a) * r, z), uv: [k / 40, s] as [number, number] });
    }
    rows.push(row);
  }
  b.net(rows, PART.body, false, true);
}

// Half thickness of a wing's profile at share `c` of its depth.
const profile = (c: number) => 5 * (0.2969 * Math.sqrt(c) - 0.126 * c - 0.3516 * c * c + 0.2843 * c ** 3 - 0.1036 * c ** 4);

type Section = { origin: THREE.Vector3; chord: number; thick: number; up: THREE.Vector3; share: number; flex: number; twist?: number };

// Skin over a row of profiles: over the top from back to front, back below.
function foil(b: Builder, sections: Section[], part: number, flip: boolean, camber = 0) {
  const n = 14;
  const rows = sections.map(({ origin, chord, thick, up, share, flex, twist = 0 }) => {
    const row = [];
    for (let k = -n; k <= n; k++) {
      const u = Math.abs(k) / n;
      const c = u * u * (1.5 - 0.5 * u);
      const h = Math.sign(-k) * profile(c) * thick + camber * 4 * c * (1 - c) * (1 - 0.6 * c) - twist * (c - 0.3);
      row.push({ p: origin.clone().addScaledVector(up, h * chord).add(new THREE.Vector3(0, 0, -c * chord)), uv: [c, share] as [number, number], flex });
    }
    return row;
  });
  b.net(rows, part, flip, false);
}

function wing(b: Builder, side: 1 | -1) {
  const sections: Section[] = [];
  for (let i = 0; i <= 34; i++) {
    const s = i / 34;
    // Straight out to 0.9, then the tip sweeps up and back in one curve.
    const tip = Math.max(0, (s - 0.86) / 0.14);
    const x = HALF_SPAN * (0.05 + 0.95 * s) - 0.022 * tip * tip;
    const y = -0.021 + 0.062 * s + 0.052 * Math.pow(tip, 2.1);
    const chord = curve([[0, 0.205], [0.34, 0.118], [0.86, 0.05], [0.94, 0.036], [1, 0.012]], s);
    const lead = 0.152 - 0.3 * s - 0.055 * Math.pow(tip, 1.6);
    const lean = 0.06 + 1.05 * Math.pow(tip, 1.3);
    sections.push({
      origin: new THREE.Vector3(side * x, y, lead),
      chord,
      thick: curve([[0, 0.135], [0.34, 0.11], [1, 0.085]], s),
      up: new THREE.Vector3(-side * Math.sin(lean), Math.cos(lean), 0),
      share: s,
      flex: Math.max(0, s - 0.06),
      twist: 0.045 * (1 - s),
    });
  }
  foil(b, sections, PART.wing, side < 0, 0.018);
}

function tailplane(b: Builder, side: 1 | -1) {
  const sections: Section[] = [];
  for (let i = 0; i <= 8; i++) {
    const s = i / 8;
    const end = Math.max(0, (s - 0.88) / 0.12);
    sections.push({
      origin: new THREE.Vector3(side * (0.006 + 0.17 * s), 0.028 + 0.022 * s, -0.352 - 0.115 * s - 0.012 * end * end),
      chord: (0.098 - 0.06 * s) * (1 - 0.35 * end * end),
      thick: 0.09,
      up: new THREE.Vector3(-side * 0.12, 0.99, 0),
      share: s * 0.9,
      flex: 0,
    });
  }
  foil(b, sections, PART.wing, side < 0);
}

function fin(b: Builder) {
  const sections: Section[] = [];
  for (let i = 0; i <= 12; i++) {
    const s = i / 12;
    const foot = Math.pow(1 - Math.min(1, s / 0.22), 2);
    const end = Math.max(0, (s - 0.9) / 0.1);
    sections.push({
      origin: new THREE.Vector3(0, 0.036 + 0.152 * s, -0.292 - 0.135 * s + 0.062 * foot - 0.012 * end * end),
      chord: 0.148 - 0.082 * s + 0.062 * foot - 0.014 * end * end,
      thick: 0.095 - 0.03 * foot,
      up: new THREE.Vector3(1, 0, 0),
      share: s,
      flex: 0,
    });
  }
  foil(b, sections, PART.tail, false);
}

// Turns a line of (distance behind the front, radius) round the engine's axis.
function turned(b: Builder, line: readonly (readonly [number, number])[], x: number, part: number, inward: boolean) {
  const rows = line.map(([d, r], i) => {
    const row = [];
    for (let k = 0; k <= 32; k++) {
      const a = (k / 32) * Math.PI * 2;
      row.push({
        p: new THREE.Vector3(x + Math.sin(a) * r, ENGINE.up + Math.cos(a) * r, ENGINE.front - d),
        uv: [k / 32, i / (line.length - 1)] as [number, number],
        flex: ENGINE.side / HALF_SPAN - 0.08,
      });
    }
    return row;
  });
  b.net(rows, part, inward, true);
}

function engine(b: Builder, side: 1 | -1) {
  const x = side * ENGINE.side;
  const R = ENGINE.radius;
  const L = ENGINE.length;
  // Bare metal lip, painted cowl, dark intake with the hub, hot nozzle and cone.
  turned(b, [[0.006, R * 0.86], [0.002, R * 0.875], [0, R * 0.9], [0.0015, R * 0.93], [0.005, R * 0.96], [0.01, R * 0.98]], x, PART.metal, false);
  turned(b, [[0.01, R * 0.98], [0.024, R], [0.045, R * 0.99], [0.066, R * 0.91], [L * 0.8, R * 0.8]], x, PART.wing, false);
  turned(b, [[0.006, R * 0.86], [0.016, R * 0.85], [0.024, R * 0.85], [0.0241, R * 0.3], [0.013, R * 0.12], [0.011, 0]], x, PART.dark, true);
  turned(b, [[L * 0.8, R * 0.8], [L * 0.79, R * 0.58]], x, PART.dark, false);
  turned(b, [[L * 0.74, R * 0.6], [L * 0.86, R * 0.56], [L, R * 0.42], [L * 0.99, R * 0.32], [L * 1.16, R * 0.05]], x, PART.hot, false);
  // The pylon that holds it under the wing.
  const sections: Section[] = [0, 0.5, 1].map((s) => ({
    origin: new THREE.Vector3(x, ENGINE.up + R * 0.72 + 0.034 * s, 0.098 - 0.045 * s),
    chord: 0.108 - 0.02 * s,
    thick: 0.1,
    up: new THREE.Vector3(1, 0, 0),
    share: 0.2,
    flex: ENGINE.side / HALF_SPAN - 0.08,
  }));
  foil(b, sections, PART.wing, false);
}

// The bulge where the wings meet the body.
function belly(b: Builder) {
  const rows = [];
  for (let i = 0; i <= 16; i++) {
    const s = i / 16;
    const r = Math.pow(Math.sin(Math.PI * s), 0.55);
    const row = [];
    for (let k = 0; k <= 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      row.push({ p: new THREE.Vector3(Math.sin(a) * 0.046 * r, -0.03 + Math.cos(a) * 0.0245 * r, 0.185 - 0.33 * s), uv: [k / 24, s] as [number, number] });
    }
    rows.push(row);
  }
  b.net(rows, PART.wing, false, true);
}

export function airlinerGeometry(): THREE.BufferGeometry {
  const b = new Builder();
  body(b);
  belly(b);
  fin(b);
  for (const side of [1, -1] as const) {
    wing(b, side);
    tailplane(b, side);
    engine(b, side);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(b.position, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(b.normal, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(b.uv, 2));
  g.setAttribute("part", new THREE.Float32BufferAttribute(b.part, 1));
  g.setAttribute("flex", new THREE.Float32BufferAttribute(b.flex, 1));
  g.setIndex(b.index);
  return g;
}

// Red on the left tip, green on the right, white behind them, a white flash at
// both tips and the tail, a red one over and under the body.
export function lampGeometry(): THREE.BufferGeometry {
  const tipX = HALF_SPAN - 0.022;
  const lamps: [p: [number, number, number], colour: [number, number, number], size: number, flash: number, flex: number][] = [
    [[tipX, 0.09, -0.19], [1, 0.1, 0.06], 1, -1, 0.94],
    [[-tipX, 0.09, -0.19], [0.1, 1, 0.35], 1, -1, 0.94],
    [[tipX, 0.09, -0.205], [1, 0.97, 0.92], 2.4, 0, 0.94],
    [[-tipX, 0.09, -0.205], [1, 0.97, 0.92], 2.4, 0, 0.94],
    [[0, 0.031, -0.503], [1, 0.97, 0.92], 1.7, 0.02, 0],
    [[0, 0.05, 0.02], [1, 0.13, 0.07], 1.4, 0.5, 0],
    [[0, -0.057, 0.03], [1, 0.13, 0.07], 1.4, 0.5, 0],
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(lamps.flatMap((l) => l[0]), 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(lamps.flatMap((l) => l[1]), 3));
  g.setAttribute("kind", new THREE.Float32BufferAttribute(lamps.flatMap((l) => [l[2], l[3], l[4]]), 3));
  return g;
}

// The two trails: a ribbon each, bent into place by TRAIL_VERTEX.
export function trailGeometry(): THREE.BufferGeometry {
  const n = 72;
  const position: number[] = [];
  const index: number[] = [];
  for (const engineSide of [1, -1]) {
    const start = position.length / 3;
    for (let i = 0; i <= n; i++) {
      position.push(i / n, -1, engineSide, i / n, 1, engineSide);
      if (i === 0) continue;
      const k = start + i * 2;
      index.push(k - 2, k - 1, k, k, k - 1, k + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  return g;
}
