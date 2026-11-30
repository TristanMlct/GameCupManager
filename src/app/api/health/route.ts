import { type NextRequest } from "next/server";
import { db } from "@/lib/db";

/**
 * Sonde de santé.
 *  - /api/health?live  : le processus répond (liveness) — ne touche pas la base
 *  - /api/health       : l'application est prête, base de données comprise (readiness)
 */
export async function GET(req: NextRequest) {
  if (req.nextUrl.searchParams.has("live")) return Response.json({ status: "ok" });
  try {
    await db.$queryRaw`SELECT 1`;
    return Response.json({ status: "ok", database: "ok" });
  } catch {
    return Response.json({ status: "error", database: "unreachable" }, { status: 503 });
  }
}
