// Gets the flight ready behind the globe, in two steps: the files while the page
// is idle, the stage (shaders, textures: seconds of work) once a vacation is
// picked. A stage nobody uses is taken down again. No three.js in this file.
import { startLevel } from "@/lib/flight-plan";
import { loadLandMask } from "../land";
import { isCoarsePointer, prefersReducedMotion, webglAvailable } from "../webgl";
import { fetchPictures } from "./assets";
import type { Stage } from "./stage";

const KEEP_MS = 45_000;

type Device = Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };

export type FlightDevice = { coarse: boolean; memoryGb?: number; cores?: number };

export function flightDevice(): FlightDevice {
  const nav = navigator as Device;
  return { coarse: isCoarsePointer(), memoryGb: nav.deviceMemory, cores: nav.hardwareConcurrency };
}

// Whether to show the film at all: else the route is drawn on paper.
export function canFilm(): boolean {
  const nav = navigator as Device;
  return !prefersReducedMotion() && !nav.connection?.saveData && (nav.deviceMemory ?? 8) > 2 && webglAvailable();
}

const loadShell = () => import("./FlightShell");
export type ShellModule = Awaited<ReturnType<typeof loadShell>>;
let shell: Promise<ShellModule> | null = null;
let shellNow: ShellModule | null = null;

export function flightShell(): Promise<ShellModule> {
  shell ??= loadShell().then(
    (m) => (shellNow = m),
    (err) => {
      shell = null;
      throw err;
    },
  );
  return shell;
}

// The shell when it is already here, so a tap can answer at once.
export const flightShellNow = (): ShellModule | null => shellNow;

// Downloads only, nothing unpacked.
export function fetchFlight(): void {
  const quiet = () => {};
  void flightShell().catch(quiet);
  void loadLandMask().catch(quiet);
  if (!canFilm()) return;
  void import("./stage").catch(quiet);
  void fetchPictures().catch(quiet);
}

let waiting: { stage: Promise<Stage>; timer: number } | null = null;

const takeDown = (stage: Promise<Stage>) => void stage.then((s) => s.dispose()).catch(() => {});

export function warmStage(): void {
  void flightShell().catch(() => {});
  if (!canFilm()) return;
  if (waiting) window.clearTimeout(waiting.timer);
  else {
    // Half the pictures' size wherever the largest quality is not tried anyway.
    const small = startLevel(flightDevice()) > 0;
    const stage = import("./stage").then((m) => m.buildStage({ small }));
    stage.catch(() => {
      if (waiting?.stage === stage) dropStage();
    });
    waiting = { stage, timer: 0 };
  }
  waiting.timer = window.setTimeout(dropStage, KEEP_MS);
}

export function dropStage(): void {
  if (!waiting) return;
  window.clearTimeout(waiting.timer);
  takeDown(waiting.stage);
  waiting = null;
}

// Hands the stage over: whoever takes it takes it down. Null: no film here.
export function takeStage(): Promise<Stage> | null {
  if (!canFilm()) return null;
  if (!waiting) warmStage();
  const { stage, timer } = waiting!;
  window.clearTimeout(timer);
  waiting = null;
  return stage;
}
