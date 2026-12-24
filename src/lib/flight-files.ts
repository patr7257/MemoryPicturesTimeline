// The pictures of the earth used by the flight (public/flight, made by
// scripts/build-flight-earth.mjs from NASA's Blue Marble, public domain).
// Browsers keep them for good: a changed picture gets a new number in its name.
export const FLIGHT_FILES = {
  earth: "/flight/earth-1.webp",
  europe: "/flight/europe-1.webp",
  night: "/flight/night-1.webp",
  relief: "/flight/relief-1.webp",
  clouds: "/flight/clouds-1.webp",
} as const;

export type FlightFile = keyof typeof FLIGHT_FILES;

// The part of the world europe-1.webp covers, in degrees.
export const EUROPE_BOX = { west: -25, east: 45, south: 34, north: 72 } as const;
