// The pass a TV reads with: a signed value holding the user id, the purpose and
// an expiry. It is not a session and is accepted only under /api/cast/. Pure
// (the secret and the clock are passed in), tested in pass.test.ts. Never log
// a pass.
import { createHmac, hkdfSync, timingSafeEqual } from "node:crypto";

export const PASS_LIFETIME_MS = 12 * 60 * 60 * 1000;

const PURPOSE = "cast";

// Keys derived per purpose, so nothing signed here is valid for the login (or
// the other way round), and a viewer key is never a pass signature.
function hmac(secret: string, purpose: string, value: string): string {
  if (!secret) throw new Error("No secret to sign with");
  const key = Buffer.from(hkdfSync("sha256", secret, "", purpose, 32));
  return createHmac("sha256", key).update(value).digest("base64url");
}

const signature = (payload: string, secret: string): string => hmac(secret, "memories-cast-v1", payload);

export function signPass(userId: string, secret: string, now: Date): { pass: string; expiresAt: string } {
  const exp = now.getTime() + PASS_LIFETIME_MS;
  const payload = Buffer.from(JSON.stringify({ purpose: PURPOSE, sub: userId, exp })).toString("base64url");
  return { pass: `${payload}.${signature(payload, secret)}`, expiresAt: new Date(exp).toISOString() };
}

// Null for anything that is not a pass signed with this secret and still valid.
export function readPass(pass: string, secret: string, now: Date): { userId: string; expiresAt: string } | null {
  if (!secret) return null;
  const parts = pass.split(".");
  if (parts.length !== 2) return null;
  const [payload, given] = parts;
  // The encoded text is compared, not the decoded bytes: base64url decoding
  // ignores the last character's spare bits.
  const a = Buffer.from(given);
  const b = Buffer.from(signature(payload, secret));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  // Signed by us, so this is the JSON signPass wrote.
  const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
    purpose: string;
    sub: string;
    exp: number;
  };
  if (data.purpose !== PURPOSE || now.getTime() >= data.exp) return null;
  return { userId: data.sub, expiresAt: new Date(data.exp).toISOString() };
}

// Stable per person, so the TV can tell a reconnect from a take-over without
// learning the user id.
export const viewerKey = (userId: string, secret: string): string =>
  hmac(secret, "memories-cast-viewer-v1", userId);
