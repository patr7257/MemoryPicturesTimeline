import { expect, it } from "vitest";

import nextConfig from "../../../next.config";

it("lets browsers keep the example's photos, unlike the pages", async () => {
  const rules = await nextConfig.headers!();
  const photos = rules.findIndex((r) => r.source === "/demo-photos/:path*");
  const pages = rules.findIndex((r) => r.source.startsWith("/((?!"));
  // The last rule that matches decides.
  expect(photos).toBeGreaterThan(pages);
  expect(rules[photos].headers).toEqual([{ key: "Cache-Control", value: "public, max-age=2592000" }]);
});
