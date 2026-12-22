import { beforeEach, describe, expect, it, vi } from "vitest";

const send = vi.hoisted(() => vi.fn());
vi.mock("./r2", () => ({ getR2: () => ({ send }), r2Bucket: () => "bucket" }));

import { photoImageResponse } from "./image-response";

const photo = { r2KeyOriginal: "orig/a/IMG 1.jpg", r2Key1200: "w1200/a.webp", r2Key400: "w400/a.webp" };
const object = (over: Record<string, unknown> = {}) => ({
  ContentType: "image/png",
  ContentLength: 5,
  Body: { transformToWebStream: () => new Blob(["bytes"]).stream() },
  ...over,
});
const requestedKey = (): string => send.mock.calls[0][0].input.Key;

describe("photoImageResponse", () => {
  beforeEach(() => {
    send.mockReset();
    send.mockResolvedValue(object());
  });

  it("streams the resized copies as WebP, cached privately", async () => {
    const res = await photoImageResponse(photo, "400");
    expect(requestedKey()).toBe(photo.r2Key400);
    expect(res.status).toBe(200);
    expect(Object.fromEntries(res.headers)).toEqual({
      "content-type": "image/webp",
      "cache-control": "private, max-age=31536000, immutable",
      "content-length": "5",
    });
    expect(await res.text()).toBe("bytes");
  });

  it("sets the caching it is asked for, also when the file is missing", async () => {
    const res = await photoImageResponse(photo, "400", "private, no-store");
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    send.mockRejectedValue(Object.assign(new Error("gone"), { name: "NoSuchKey" }));
    const missing = await photoImageResponse(photo, "400", "private, no-store");
    expect(missing.status).toBe(404);
    expect(missing.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it("tells the TV to try again when storage itself fails, so the show does not skip", async () => {
    send.mockRejectedValue(new Error("connect ETIMEDOUT"));
    const res = await photoImageResponse(photo, "400", "private, no-store");
    expect(res.status).toBe(503);
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it("picks the 1200 copy for 1200", async () => {
    await photoImageResponse(photo, "1200");
    expect(requestedKey()).toBe(photo.r2Key1200);
  });

  it("serves the original under its own type and file name", async () => {
    const res = await photoImageResponse(photo, "orig");
    expect(requestedKey()).toBe(photo.r2KeyOriginal);
    expect(res.headers.get("Content-Type")).toBe("image/png");
    expect(res.headers.get("Content-Disposition")).toBe('inline; filename="IMG 1.jpg"');
  });

  it("falls back to JPEG for an original without a type, and leaves an unknown length out", async () => {
    send.mockResolvedValue(object({ ContentType: undefined, ContentLength: undefined }));
    const res = await photoImageResponse(photo, "orig");
    expect(res.headers.get("Content-Type")).toBe("image/jpeg");
    expect(res.headers.has("Content-Length")).toBe(false);
  });

  it("answers 404 when the file is missing in storage", async () => {
    send.mockRejectedValue(new Error("NoSuchKey"));
    const res = await photoImageResponse(photo, "400");
    expect(res.status).toBe(404);
    expect(await res.text()).toBe("Not found in storage");
  });
});
