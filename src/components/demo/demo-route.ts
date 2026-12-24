// Where a link inside the example may lead. The shared components build their own
// addresses with useAppHref and tripHref; this catches a link that was forgotten,
// so nobody walks out of the example into a login page or, when signed in, into
// their own family. Pure.
import type { Route } from "next";

import { demoHref } from "../../lib/demo/ids";
import { activeSection, appPath, MY_FAMILY } from "../../lib/nav";
import { wantsNewVacation } from "../../lib/vacations-view";

// "leave": follow the link as it is. "ask": it needs an account. Otherwise the
// same page inside the example.
export function demoRoute(address: string): "leave" | "ask" | Route {
  const [path, query = ""] = address.split("#")[0].split("?");
  if (path === "/" || appPath(path) !== path) return "leave";
  const section = path === MY_FAMILY || path.startsWith(`${MY_FAMILY}/`) ? "family" : activeSection(path);
  if (section === null) return "leave";
  if (section === "upload" || section === "admin" || section === "notifications" || section === "settings") return "ask";
  if (/^\/trips\/[^/]+\/edit\/?$/.test(path) || wantsNewVacation(new URLSearchParams(query))) return "ask";
  // The example has one family, so its page needs no id.
  return demoHref(section === "family" ? "/family" : address);
}
