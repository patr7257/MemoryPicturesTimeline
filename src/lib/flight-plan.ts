// The plan of a flight to a vacation: how long it plays, where the plane is at
// each moment, how the camera moves, what the progress line says and how good
// the picture may be. Pure, no three.js: everything on screen follows from here.
import { HOME, angularDistance, clamp, latLngToVec, lngDelta, slerp, vecToLatLng, type LatLng } from "./globe-math";

export const EARTH_KM = 6371;
export const MIN_SECONDS = 5;
export const MAX_SECONDS = 10;

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export function smooth(a: number, b: number, x: number): number {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}
// Softer at both ends than smooth(): for moves of the camera.
export function smoother(a: number, b: number, x: number): number {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

// Seconds the flight plays for a leg spanning `angle` radians: 5 for a short
// hop, 10 for the far side of the world, steeper at first and flat at the end.
export function flightSeconds(angle: number): number {
  const share = clamp(Number.isFinite(angle) ? angle / Math.PI : 0, 0, 1);
  return MIN_SECONDS + ((MAX_SECONDS - MIN_SECONDS) * (1 - Math.exp(-2.2 * share))) / (1 - Math.exp(-2.2));
}

// Hours the real flight would take, with half an hour for the climb and descent.
export function flightHours(km: number): number {
  return Math.max(0, km) / 860 + 0.5;
}

// --- The sun --------------------------------------------------------------

// Early May, when it is neither winter in the north nor in the south.
const SUN_LAT = 15;

// Where the sun stands straight overhead at `utc` hours.
export function sunSpot(utc: number): LatLng {
  return { lat: SUN_LAT, lng: lngDelta(0, (12 - utc) * 15) };
}

// Height of the sun over the horizon, in degrees.
export function sunHeight(at: LatLng, utc: number): number {
  const sun = sunSpot(utc);
  return 90 - (angularDistance(latLngToVec(at.lat, at.lng), latLngToVec(sun.lat, sun.lng)) * 180) / Math.PI;
}

// Time by the sun, 0 to 24.
export function localHour(lng: number, utc: number): number {
  return (((utc + lng / 15) % 24) + 24) % 24;
}

// The hour (UTC) the plane leaves: by daylight, and so that it lands in low,
// golden light when the length of the flight allows it.
export function departureHour(from: LatLng, to: LatLng, hours: number): number {
  let best = 12;
  let bestScore = -Infinity;
  for (let local = 7; local <= 18.5; local += 0.25) {
    const utc = local - from.lng / 15;
    const start = sunHeight(from, utc);
    const end = sunHeight(to, utc + hours);
    const score = -Math.abs(end - 5) - 3 * Math.max(0, 11 - start) - 0.1 * Math.abs(local - 16);
    if (score > bestScore) {
      bestScore = score;
      best = utc;
    }
  }
  return best;
}

// Whether the sun goes down and stays away for a part of the flight.
export function goesThroughNight(plan: FlightPlan): boolean {
  const [a, b] = [latLngToVec(plan.from.lat, plan.from.lng), latLngToVec(plan.to.lat, plan.to.lng)];
  for (const share of [0.3, 0.4, 0.5, 0.6, 0.7]) {
    if (sunHeight(vecToLatLng(slerp(a, b, share)), plan.departUtc + share * plan.hours) < -6) return true;
  }
  return false;
}

// --- The plan ---------------------------------------------------------------

export type FlightPlan = {
  from: LatLng;
  to: LatLng;
  angle: number;
  km: number;
  hours: number;
  departUtc: number;
  // All in seconds from the start.
  seconds: number;
  // The camera has reached the plane, inside the clouds over the departure.
  dive: number;
  // Open the vacation's page under the flight.
  open: number;
  // The descent starts here; without a page the plane circles instead.
  hold: number;
  // Nothing but haze is left: the cover photo comes up.
  haze: number;
};

export function planFlight(to: LatLng, from: LatLng = HOME): FlightPlan {
  const angle = angularDistance(latLngToVec(from.lat, from.lng), latLngToVec(to.lat, to.lng));
  const km = angle * EARTH_KM;
  const seconds = flightSeconds(angle);
  const hours = flightHours(km);
  const dive = 1.35 + 0.05 * (seconds - MIN_SECONDS);
  return {
    from,
    to,
    angle,
    km,
    hours,
    departUtc: departureHour(from, to, hours),
    seconds,
    dive,
    open: Math.max(dive + 0.25, seconds * 0.42),
    hold: seconds - 1.95,
    haze: seconds - 0.75,
  };
}

// Share of the route flown at `t` seconds, 0 to 1.
export function routeShare(plan: FlightPlan, t: number): number {
  return smooth(plan.dive * 0.6, plan.seconds - 0.5, t);
}

// 0 in the clouds at both ends, 1 at the top of the flight.
export function climbShare(plan: FlightPlan, t: number): number {
  const up = smoother(plan.dive - 0.35, plan.dive + 0.7 + 0.3 * (plan.hold - plan.dive), t);
  const down = smoother(plan.hold - 0.55, plan.seconds - 0.35, t);
  return up * (1 - down);
}

// In earth radii. The world is drawn taller than it is, or a plane this large
// would scrape the ground: the clouds lie between these two heights.
export const CLOUD_BASE = 0.0085;
export const CLOUD_TOP = 0.0185;
const LOW = 0.0128;

export function topHeight(angle: number): number {
  return clamp(0.036 + 0.05 * angle, 0.036, 0.11);
}

export function planeHeight(plan: FlightPlan, t: number): number {
  return Math.exp(lerp(Math.log(LOW), Math.log(topHeight(plan.angle)), climbShare(plan, t)));
}

// Length of the plane in earth radii. It grows a little with the height, so the
// ground shrinks under it while it stays the same size on the screen.
export function planeLength(plan: FlightPlan, t: number): number {
  return 0.0021 * Math.pow(planeHeight(plan, t) / LOW, 0.62);
}

// --- The camera ---------------------------------------------------------------

export type Rig = {
  // Around the plane, in degrees: 0 ahead of the nose, 90 beside it, 180 behind.
  around: number;
  // Above it, in degrees.
  above: number;
  // In plane lengths.
  away: number;
  // Where the camera looks, in plane lengths ahead of the plane's middle.
  ahead: number;
};

type Key = [t: number, around: number, above: number, away: number, ahead: number];

function rigKeys(plan: FlightPlan): Key[] {
  const { dive, hold, seconds } = plan;
  const long = smooth(0.3, 1.2, plan.angle);
  const span = hold - dive;
  return [
    [dive - 0.6, 158, 0, 1.5, 0.12],
    [dive + 0.25, 139, 5, 1.22, 0.04],
    [dive + 0.25 + span * 0.42, lerp(104, 98, long), lerp(17, 20, long), lerp(1.85, 2.2, long), 0.08],
    [dive + span * 0.82, lerp(92, 64, long), lerp(25, 27, long), lerp(2.25, 2.6, long), 0.08],
    [hold + 0.35, lerp(112, 100, long), 25, 2.2, 0.25],
    [seconds - 0.4, 158, 16, 1.9, 0.6],
  ];
}

// A smooth curve through the keys: no corner in speed, no overshoot.
export function throughKeys(keys: readonly (readonly number[])[], t: number, column: number): number {
  const n = keys.length;
  if (t <= keys[0][0]) return keys[0][column];
  if (t >= keys[n - 1][0]) return keys[n - 1][column];
  let i = 0;
  while (t > keys[i + 1][0]) i++;
  const slope = (k: number) => (keys[k + 1][column] - keys[k][column]) / (keys[k + 1][0] - keys[k][0]);
  const tangent = (k: number) => {
    if (k === 0 || k === n - 1) return 0;
    const a = slope(k - 1);
    const b = slope(k);
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  };
  const w = keys[i + 1][0] - keys[i][0];
  const x = (t - keys[i][0]) / w;
  const [p, q] = [keys[i][column], keys[i + 1][column]];
  const [m, k] = [tangent(i) * w, tangent(i + 1) * w];
  return p + x * (m + x * (3 * (q - p) - 2 * m - k + x * (2 * (p - q) + m + k)));
}

export function cameraRig(plan: FlightPlan, t: number): Rig {
  const keys = rigKeys(plan);
  const at = (column: number) => throughKeys(keys, t, column);
  return { around: at(1), above: at(2), away: at(3), ahead: at(4) };
}

// Bank of the plane in radians: into the route after take-off, a little back
// before landing, and hardly ever quite still.
export function planeBank(plan: FlightPlan, t: number): number {
  const x = t - plan.dive;
  const turn = 0.42 * smooth(-0.6, 0.25, x) * (1 - smooth(0.5, 1.9, x));
  const back = -0.24 * smooth(plan.hold - 0.3, plan.hold + 0.7, t) * (1 - smooth(plan.hold + 0.7, plan.seconds, t));
  return turn + back + 0.018 * Math.sin(t * 1.7) + 0.01 * Math.sin(t * 3.1 + 1);
}

// How far the nose still points away from the route, in radians.
export function planeTurn(plan: FlightPlan, t: number): number {
  return -0.55 * (1 - smooth(plan.dive - 0.4, plan.dive + 1.5, t));
}

// --- The progress line ----------------------------------------------------------

export type Progress = {
  share: number;
  kmLeft: number;
  // "18:25", by the sun where the plane is, in steps of five minutes.
  clock: string;
  // Height a real flight would have, in metres, rounded to a hundred.
  metres: number;
};

export function progressAt(plan: FlightPlan, t: number, lng: number): Progress {
  const share = routeShare(plan, t);
  const minutes = Math.round((localHour(lng, plan.departUtc + share * plan.hours) * 60) / 5) * 5;
  const clock = `${String(Math.floor(minutes / 60) % 24).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
  // A real climb takes some 200 km, however long the rest is.
  const edge = clamp(200 / Math.max(1, plan.km), 0.08, 0.5);
  const cruise = plan.km < 700 ? 8000 : 11000;
  const height = cruise * smooth(0, edge, share) * (1 - smooth(1 - edge, 1, share));
  return { share, kmLeft: Math.round(plan.km * (1 - share)), clock, metres: Math.round(height / 100) * 100 };
}

// --- The quality of the picture -----------------------------------------------

export type Quality = {
  // Largest number of device pixels per CSS pixel.
  pixels: number;
  // Size of the cloud picture against the screen's.
  clouds: number;
  // Samples along a ray through the clouds.
  steps: number;
};

export const QUALITY: readonly Quality[] = [
  { pixels: 2, clouds: 0.5, steps: 56 },
  { pixels: 1.5, clouds: 0.45, steps: 44 },
  { pixels: 1.25, clouds: 0.38, steps: 34 },
  { pixels: 1, clouds: 0.34, steps: 26 },
  { pixels: 0.7, clouds: 0.34, steps: 20 },
];

export type Pace = { level: number; slow: number; tooSlow: boolean };

// Takes one frame's length into account. A step down after a run of slow frames,
// never up again: a picture that changes back and forth is worse than either.
// `tooSlow` when even the plainest picture stutters: the flight then ends.
export function nextPace(pace: Pace, frameMs: number): Pace {
  // One long frame (a page being built, a tab coming back) says nothing.
  if (!(frameMs > 0) || frameMs > 250) return pace;
  const slow = clamp(pace.slow + (frameMs > 40 ? 3 : frameMs > 21 ? 1 : -1), 0, 60);
  const last = pace.level === QUALITY.length - 1;
  if (slow < (last ? 60 : 9)) return { ...pace, slow };
  return last ? { ...pace, slow, tooSlow: true } : { level: pace.level + 1, slow: 0, tooSlow: false };
}

// Where to begin: a phone or a small machine never tries the largest picture.
export function startLevel(device: { coarse: boolean; memoryGb?: number; cores?: number }): number {
  const small = (device.memoryGb ?? 8) <= 3 || (device.cores ?? 8) <= 3;
  if (small) return 2;
  return device.coarse ? 1 : 0;
}
