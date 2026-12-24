import { afterEach, describe, expect, it, vi } from "vitest";

import { sendInviteEmail } from "./email";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const url = "https://app.example/app/link?invite=key.secret";
const invite = { by: "Anna <b>", family: "The Holm family", url, loginUrl: "https://app.example/login" };

function stub(answer: () => Promise<Response>) {
  vi.stubEnv("ZEPTOMAIL_TOKEN", "t");
  vi.stubEnv("ZEPTOMAIL_FROM", "noreply@app.example");
  const fetch = vi.fn(async (_url: string, _init: RequestInit) => answer());
  vi.stubGlobal("fetch", fetch);
  return () => JSON.parse(String(fetch.mock.calls[0][1].body));
}

describe("sendInviteEmail", () => {
  it("says who invited them where, with the link untracked", async () => {
    const sent = stub(async () => new Response("{}"));
    expect(await sendInviteEmail("ida@example.com", invite)).toBe(true);
    const mail = sent();
    expect(mail.subject).toBe("Anna <b> invited you to The Holm family");
    expect(mail.htmlbody).toContain(`href="${url}"`);
    expect(mail.htmlbody).toContain("Join The Holm family");
    expect(mail.htmlbody).not.toContain("<b>");
    expect(mail.textbody).toContain(url);
    expect(mail.track_clicks).toBe(false);
  });

  it("never logs the link, also when it fails", async () => {
    const logs = (["log", "info", "warn", "error"] as const).map((k) => vi.spyOn(console, k).mockImplementation(() => {}));
    stub(async () => new Response("no", { status: 500 }));
    expect(await sendInviteEmail("ida@example.com", invite)).toBe(false);
    stub(async () => Promise.reject(new Error("offline")));
    expect(await sendInviteEmail("ida@example.com", invite)).toBe(false);
    vi.stubEnv("ZEPTOMAIL_TOKEN", "");
    expect(await sendInviteEmail("ida@example.com", invite)).toBe(false);
    expect(logs.flatMap((l) => l.mock.calls).flat().map(String).join()).not.toContain("secret");
  });
});
