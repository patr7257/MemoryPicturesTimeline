// Where the queries get a country's stamp design and its part of the world. The
// rules take both as functions, so they are tested without the catalog.
import "server-only";

export { countryRegion as regionOf, stampDesign as designOf } from "./stamp-catalog";
