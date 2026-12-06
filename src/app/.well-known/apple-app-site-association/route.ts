import { buildAasa } from "@/lib/aasa";

// Read APPLE_TEAM_ID per request, not at build time.
export const dynamic = "force-dynamic";

export function GET() {
  const aasa = buildAasa(process.env.APPLE_TEAM_ID);
  if (aasa === null) return new Response(null, { status: 404 });
  return Response.json(aasa);
}
