import { previewResponse } from "@/lib/plan-preview";

// 404 everywhere but on a developer's machine: src/lib/plan-preview.ts.
export async function GET(req: Request): Promise<Response> {
  return previewResponse(process.env.NODE_ENV, new URL(req.url).searchParams.get("as"));
}
