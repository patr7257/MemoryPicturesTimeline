// The iPhone shell (a Capacitor app whose webview loads this site) and the
// sign-in mail bridge. Pure helpers, no window access at import time.
//
// Better Auth's magic link plugin (better-auth/plugins/magic-link) mails
// <origin><basePath>/magic-link/verify?token=..&callbackURL=..; opening that URL
// is what consumes the token (GET, single use). The mail therefore points at
// /app/link instead, a page that does not consume anything, and the verify URL
// is only visited from there.

export const APP_LINK_PATH = "/app/link";
export const APP_SCHEME = "memories";
// Better Auth default basePath ("/api/auth", not overridden in src/lib/auth.ts)
// plus the plugin's "/magic-link/verify" route.
export const VERIFY_PATH = "/api/auth/magic-link/verify";
const DEFAULT_CALLBACK = "/timeline";

type ShellWindow = { Capacitor?: { isNativePlatform?: () => boolean } };

export function isAppShell(win: ShellWindow | undefined): boolean {
  return win?.Capacitor?.isNativePlatform?.() === true;
}

// Marks requests from the iPhone app (appendUserAgent in mobile/capacitor.config.json).
const APP_USER_AGENT = "VacationTimelineApp";

// Whether the login page, not the public front page, should greet this request:
// the iPhone app (builds from before the mark too) and the site installed on an
// iPhone home screen. Both lack the "Safari/" every iPhone browser sends. Only a
// guess about what to show first, never a permission.
export function isAppUserAgent(ua: string): boolean {
  if (ua.includes(APP_USER_AGENT)) return true;
  return /AppleWebKit\//.test(ua) && /Mobile\//.test(ua) && !/Safari\//.test(ua);
}

// Only a same-site path: one leading "/", no second "/" or backslash, no
// control characters, spaces or backslashes anywhere (browsers fold those into
// an authority). Anything else becomes the default landing page.
function isSafePath(path: string): boolean {
  return path.startsWith("/") && !path.startsWith("//") && !/[\\\x00-\x20\x7f]/.test(path);
}

function safeCallback(callbackURL: string | null): string {
  if (callbackURL === null || !isSafePath(callbackURL)) return DEFAULT_CALLBACK;
  // Better Auth decodes callbackURL once more on verify, so the decoded form
  // must be a safe path too ("/%2F%2Fevil.example" decodes to "//evil.example").
  try {
    if (!isSafePath(decodeURIComponent(callbackURL))) return DEFAULT_CALLBACK;
  } catch {
    return DEFAULT_CALLBACK;
  }
  return callbackURL;
}

// True for iPhone, iPad and iPod browsers, including iPadOS asking for the
// desktop site ("Macintosh" with a touch screen). Only there is the app offered.
export function isIosBrowser(ua: string, maxTouchPoints: number): boolean {
  if (/iPhone|iPad|iPod/.test(ua)) return true;
  return /Macintosh/.test(ua) && maxTouchPoints > 1;
}

// Whether the shell should act on an opened app link. A link must never replace
// an existing session, and one URL is handled once per app session (a launch
// URL keeps being returned by iOS, a token works once). "source" is kept for
// the caller's logging and future rules: both sources follow the same rule.
export function shouldHandleAppLink(input: {
  url: string;
  handled: readonly string[];
  signedIn: boolean;
  source: "launch" | "open";
}): boolean {
  if (input.url === "" || input.signedIn) return false;
  return !input.handled.includes(input.url);
}

export function appLinkTarget(
  token: string | null,
  callbackURL: string | null,
  origin: string,
): { verifyUrl: string; schemeUrl: string } | null {
  if (token === null || token === "") return null;
  const verify = new URL(VERIFY_PATH, origin);
  verify.searchParams.set("token", token);
  verify.searchParams.set("callbackURL", safeCallback(callbackURL));
  const scheme = new URLSearchParams();
  scheme.set("token", token);
  scheme.set("callbackURL", safeCallback(callbackURL));
  return {
    verifyUrl: verify.toString(),
    schemeUrl: `${APP_SCHEME}://app/link?${scheme.toString()}`,
  };
}

// The link to mail for the verify URL Better Auth built. Same origin, only the
// token and callbackURL carried over. Unchanged when there is no token.
export function mailedLinkFromVerifyUrl(verifyUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(verifyUrl);
  } catch {
    return verifyUrl;
  }
  const token = parsed.searchParams.get("token");
  if (token === null || token === "") return verifyUrl;
  const link = new URL(APP_LINK_PATH, parsed.origin);
  link.searchParams.set("token", token);
  const callbackURL = parsed.searchParams.get("callbackURL");
  if (callbackURL !== null) link.searchParams.set("callbackURL", callbackURL);
  return link.toString();
}

// Whether the verify URL belongs to a new family's sign-up (src/actions/signup.ts).
export function isSignupLink(verifyUrl: string): boolean {
  try {
    return new URL(verifyUrl).searchParams.get("callbackURL")?.startsWith("/signup") ?? false;
  } catch {
    return false;
  }
}

// The six digits of a sign-in mail, from whatever was typed or pasted.
export function cleanCode(typed: string): string {
  return typed.replace(/\D/g, "").slice(0, 6);
}

// The invitation in an app link. The address is the same as a sign-in link's, so
// every installed iPhone app opens it already.
export const INVITE_PARAM = "invite";

export function inviteUrl(token: string, origin: string): string {
  const url = new URL(APP_LINK_PATH, origin);
  url.searchParams.set(INVITE_PARAM, token);
  return url.toString();
}

export const inviteSchemeUrl = (token: string): string =>
  `${APP_SCHEME}://app/link?${new URLSearchParams({ [INVITE_PARAM]: token })}`;

// The query of an app link (universal link on this origin, or memories://app/link),
// null for any other URL.
function openedAppLink(opened: string, origin: string): URLSearchParams | null {
  let parsed: URL;
  try {
    parsed = new URL(opened);
  } catch {
    return null;
  }
  const isUniversal =
    parsed.origin === new URL(origin).origin &&
    (parsed.pathname === APP_LINK_PATH || parsed.pathname === `${APP_LINK_PATH}/`);
  const isScheme =
    parsed.protocol === `${APP_SCHEME}:` &&
    parsed.host === "app" &&
    (parsed.pathname === "/link" || parsed.pathname === "/link/");
  return isUniversal || isScheme ? parsed.searchParams : null;
}

// The page of an opened invitation. It only asks, so it is safe to show to
// someone who is signed in.
export function inviteUrlFromOpenedUrl(opened: string, origin: string): string | null {
  const token = openedAppLink(opened, origin)?.get(INVITE_PARAM);
  return token ? inviteUrl(token, origin) : null;
}

// What an opened sign-in link means: the verify URL to load, or null for any
// other URL.
export function verifyUrlFromOpenedUrl(opened: string, origin: string): string | null {
  const query = openedAppLink(opened, origin);
  if (!query) return null;
  return appLinkTarget(query.get("token"), query.get("callbackURL"), origin)?.verifyUrl ?? null;
}
