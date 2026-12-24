// The stage of the flight: its own canvas with the film on it, built ahead of the
// flight and taken down after it. Reached through a dynamic import only (three).
import * as THREE from "three";

import { loadLandMask } from "../land";
import { closePictures, openPictures } from "./assets";
import { createFilm, type Film } from "./film";

export type Stage = {
  canvas: HTMLCanvasElement;
  film: Film;
  // True once the graphics card has thrown the picture away.
  lost: () => boolean;
  dispose: () => void;
};

export type StageDevice = { small: boolean };

export async function buildStage({ small }: StageDevice): Promise<Stage> {
  const [pictures, land] = await Promise.all([openPictures(small), loadLandMask()]);
  let renderer: THREE.WebGLRenderer | null = null;
  let film: Film | null = null;
  const canvas = document.createElement("canvas");
  canvas.style.cssText = "display:block;position:absolute;inset:0;width:100%;height:100%";
  let gone = false;
  const onLost = (e: Event) => {
    e.preventDefault();
    gone = true;
  };
  canvas.addEventListener("webglcontextlost", onLost);
  const dispose = () => {
    canvas.removeEventListener("webglcontextlost", onLost);
    film?.dispose();
    film = null;
    if (renderer) {
      renderer.dispose();
      // Give the memory back now, not when the page is cleaned up some day.
      renderer.forceContextLoss();
      renderer = null;
    }
    canvas.remove();
  };
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
    if (process.env.NODE_ENV === "production") renderer.debug.checkShaderErrors = false;
    if (renderer.capabilities.maxTextureSize < 8192 && !small) throw new Error("textures too large for this device");
    if (!renderer.extensions.has("EXT_color_buffer_float") && !renderer.extensions.has("EXT_color_buffer_half_float")) {
      throw new Error("no half float pictures on this device");
    }
    film = createFilm({ renderer, pictures, land });
    await film.prepare();
    if (gone) throw new Error("the graphics card gave up");
    return { canvas, film, lost: () => gone, dispose };
  } catch (err) {
    dispose();
    throw err;
  } finally {
    // The graphics card has its own copy by now.
    closePictures(pictures);
  }
}
