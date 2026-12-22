import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { expect, test } from "vitest";

// iPhones zoom the page in on a focused field whose text is under 16px, and the
// app has no way to zoom out again.
test("text fields are 16px on touch screens, outside any cascade layer", () => {
  const css = readFileSync(fileURLToPath(new URL("./globals.css", import.meta.url)), "utf8");
  const start = css.search(/^@media \(any-pointer: coarse\) \{/m);
  expect(start).toBeGreaterThan(-1);
  const rule = css.slice(start, css.indexOf("\n}", start));
  for (const field of ["input", "textarea", "select"]) expect(rule).toContain(field);
  expect(rule).toMatch(/font-size: 16px;/);
});
