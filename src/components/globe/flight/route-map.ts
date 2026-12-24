// A drawn globe with the route on it: the flight where the film cannot play, or
// for someone who asked for less movement. Plain canvas, no three.js.
import { angularDistance, latLngToVec, normalize, slerp, type Vec3 } from "../../../lib/globe-math";
import type { FlightPlan } from "../../../lib/flight-plan";

const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export type RouteView = { right: Vec3; up: Vec3; towards: Vec3; scale: number };

// Looks straight at the middle of the route, close enough for it to fill most of
// the picture and never closer than an eighth of the globe.
export function routeView(plan: FlightPlan): RouteView {
  const a = latLngToVec(plan.from.lat, plan.from.lng);
  const b = latLngToVec(plan.to.lat, plan.to.lng);
  const towards = slerp(a, b, 0.5);
  const right = normalize(cross([0, 1, 0], towards));
  const reach = Math.max(0.12, Math.sin(Math.min(Math.PI / 2, angularDistance(a, b) / 2)));
  return { right, up: cross(towards, right), towards, scale: Math.min(4, 0.62 / reach) };
}

// Where a point stands in the picture, -1 to 1 both ways, y up.
export function onMap(view: RouteView, p: Vec3): { x: number; y: number } {
  return { x: dot(view.right, p) * view.scale, y: dot(view.up, p) * view.scale };
}

// Paints the globe once. `land` is the mask of loadLandMask(), 2:1.
export function paintGlobe(canvas: HTMLCanvasElement, land: HTMLCanvasElement, plan: FlightPlan): RouteView {
  const view = routeView(plan);
  const size = canvas.width;
  const source = land.getContext("2d");
  const target = canvas.getContext("2d");
  if (!source || !target) return view;
  const { width: W, height: H } = land;
  const from = source.getImageData(0, 0, W, H).data;
  const image = target.createImageData(size, size);
  const { right, up, towards, scale } = view;
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const sx = ((i + 0.5) / size) * 2 - 1;
      const sy = 1 - ((j + 0.5) / size) * 2;
      const [x, y] = [sx / scale, sy / scale];
      const r2 = x * x + y * y;
      if (r2 >= 1) continue;
      const z = Math.sqrt(1 - r2);
      const px = right[0] * x + up[0] * y + towards[0] * z;
      const py = right[1] * x + up[1] * y + towards[1] * z;
      const pz = right[2] * x + up[2] * y + towards[2] * z;
      const u = Math.floor((Math.atan2(-pz, px) / (2 * Math.PI) + 0.5) * W) % W;
      const v = Math.min(H - 1, Math.floor((0.5 - Math.asin(Math.max(-1, Math.min(1, py))) / Math.PI) * H));
      const m = from[(v * W + u) * 4];
      const shade = 0.8 + 0.2 * z + 0.06 * (x + y);
      const k = (j * size + i) * 4;
      const [cr, cg, cb] = m > 229 ? [233, 220, 186] : [120 + m * 0.3, 174 + m * 0.2, 199 + m * 0.12];
      image.data[k] = cr * shade;
      image.data[k + 1] = cg * shade;
      image.data[k + 2] = cb * shade;
      // Fades out in a soft circle, so a close view has no hard frame.
      const edge = Math.min(1 - Math.hypot(sx, sy), (1 - Math.sqrt(r2)) * scale);
      image.data[k + 3] = 255 * Math.max(0, Math.min(1, edge * 14));
    }
  }
  target.putImageData(image, 0, 0);
  return view;
}

// The route as an SVG path in a box from 0 to 100.
export function routePath(view: RouteView, plan: FlightPlan, steps = 48): string {
  const a = latLngToVec(plan.from.lat, plan.from.lng);
  const b = latLngToVec(plan.to.lat, plan.to.lng);
  let d = "";
  for (let i = 0; i <= steps; i++) {
    const { x, y } = onMap(view, slerp(a, b, i / steps));
    d += `${i ? "L" : "M"}${(50 + x * 50).toFixed(2)} ${(50 - y * 50).toFixed(2)}`;
  }
  return d;
}
