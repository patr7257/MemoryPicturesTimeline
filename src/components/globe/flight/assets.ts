// The pictures of the earth: fetched while the page is idle, unpacked shortly
// before a flight, let go after it. No three.js here.
import { FLIGHT_FILES, type FlightFile } from "../../../lib/flight-files";

export type FlightPictures = Record<FlightFile, ImageBitmap>;

const NAMES = Object.keys(FLIGHT_FILES) as FlightFile[];
let files: Promise<Record<FlightFile, Blob>> | null = null;

// Compressed, about 3 MB in all: kept for the next flight.
export function fetchPictures(): Promise<Record<FlightFile, Blob>> {
  files ??= Promise.all(
    NAMES.map(async (name) => {
      const res = await fetch(FLIGHT_FILES[name]);
      if (!res.ok) throw new Error(`${res.status} for ${FLIGHT_FILES[name]}`);
      return [name, await res.blob()] as const;
    }),
  ).then(
    (all) => Object.fromEntries(all) as Record<FlightFile, Blob>,
    (err) => {
      files = null;
      throw err;
    },
  );
  return files;
}

// `small`: half the size, for a phone. Decoded away from the main thread.
export async function openPictures(small: boolean): Promise<FlightPictures> {
  const blobs = await fetchPictures();
  const plain = { colorSpaceConversion: "none", premultiplyAlpha: "none" } as const;
  const opened: ImageBitmap[] = [];
  try {
    const all = await Promise.all(
      NAMES.map(async (name) => {
        const half = small && (name === "earth" || name === "europe");
        const image = await createImageBitmap(blobs[name], half ? { ...plain, resizeWidth: name === "earth" ? 4096 : 2048, resizeQuality: "high" } : plain);
        opened.push(image);
        return [name, image] as const;
      }),
    );
    return Object.fromEntries(all) as FlightPictures;
  } catch (err) {
    for (const image of opened) image.close();
    throw err;
  }
}

export function closePictures(pictures: FlightPictures): void {
  for (const name of NAMES) pictures[name].close();
}
