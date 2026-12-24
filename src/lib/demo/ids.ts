// Ids and addresses of the example under /demo. Real ids are uuids, so an id
// with this prefix never matches a database row. Pure: no imports but types.
import type { Route } from "next";

// The start of every address of the example.
export const DEMO_PREFIX = "/demo";

// The start of every id of the example.
export const DEMO_ID_PREFIX = "demo-";

// Whether an id belongs to the example.
export function isDemoId(id: string): boolean {
  return id.startsWith(DEMO_ID_PREFIX);
}

// An app address ("/timeline", "/map?person=x") moved into the example.
export function demoHref(path: string): Route {
  return `${DEMO_PREFIX}${path}` as Route;
}

// A vacation's page: in the example for an example id, else the real one.
export function tripHref(tripId: string): Route {
  const path = `/trips/${tripId}`;
  return isDemoId(tripId) ? demoHref(path) : (path as Route);
}
