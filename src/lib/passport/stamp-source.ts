// Where the queries get a country's stamp design and its part of the world. The
// rules take both as functions, so they are tested without the catalog.
import "server-only";

// @ts-ignore: the catalog arrives with the stamps branch; drop this line once merged.
export { countryRegion as regionOf, stampDesign as designOf } from "./stamp-catalog";
