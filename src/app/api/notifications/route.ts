import { getViewerOrNull } from "@/lib/access";
import { countUnread, getNotifications } from "@/lib/notifications/queries";
import { parseCursor, PER_PAGE } from "@/lib/notifications/rules";
import { markNotificationsRead } from "@/lib/notifications/store";

const PRIVATE = { headers: { "Cache-Control": "no-store" } };

// ?count=1: only the number of unread ones. Else a page: limit, unread=1, before.
export async function GET(req: Request): Promise<Response> {
  const viewer = await getViewerOrNull();
  if (!viewer) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const params = new URL(req.url).searchParams;
  if (params.get("count") === "1") return Response.json({ unread: await countUnread(viewer) }, PRIVATE);
  const limit = Math.min(Math.max(Math.trunc(Number(params.get("limit"))) || PER_PAGE, 1), PER_PAGE);
  const page = await getNotifications(viewer, {
    limit,
    unread: params.get("unread") === "1",
    before: parseCursor(params.get("before")),
  });
  return Response.json(page, PRIVATE);
}

// Body: { read: "all" } or { read: "<id>" }. An id that is not theirs changes
// nothing, like the mark of a push the bell does not list.
export async function POST(req: Request): Promise<Response> {
  const viewer = await getViewerOrNull();
  if (!viewer) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { read?: unknown } | null;
  if (typeof body?.read !== "string" || !/^[A-Za-z0-9-]{3,40}$/.test(body.read)) {
    return Response.json({ error: "Bad request" }, { status: 400 });
  }
  await markNotificationsRead(viewer.userId, body.read);
  return new Response(null, { status: 204 });
}
