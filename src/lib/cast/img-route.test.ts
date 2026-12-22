import { expect, it, vi } from "vitest";

const stored = { ContentLength: 1, Body: { transformToWebStream: () => new Blob(["x"]).stream() } };
vi.mock("@/lib/r2", () => ({ r2Configured: () => true }));
// The path alias is not set up in the tests.
vi.mock("@/lib/cast/request", () => vi.importActual("./request"));
vi.mock("@/lib/image-response", () => vi.importActual("../image-response"));
vi.mock("../r2", () => ({ getR2: () => ({ send: async () => stored }), r2Bucket: () => "bucket" }));
vi.mock("@/lib/cast/queries", () => ({
  castViewer: async () => ({ viewer: {} }),
  findCastPhoto: async () => ({ photo: { r2KeyOriginal: "o", r2Key1200: "b", r2Key400: "a" } }),
}));

import { GET } from "../../app/api/cast/img/[id]/[size]/route";

it("lets nothing keep a photo that was read with a pass", async () => {
  const res = await GET(new Request("https://example.test/"), {
    params: Promise.resolve({ id: "x", size: "400" }),
  });
  expect(res.status).toBe(200);
  expect(res.headers.get("Cache-Control")).toBe("private, no-store");
});
