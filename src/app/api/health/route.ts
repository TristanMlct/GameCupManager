import { type NextRequest } from "next/server";
import { db } from "@/lib/db";

/** Commit (ou tag) du code embarqué dans l'image, fixé au build (APP_VERSION). */
const version = process.env.APP_VERSION || "inconnue";

/**
 * Sonde de santé.
 *  - /api/health?live  : le processus répond (liveness) — ne touche pas la base
 *  - /api/health       : l'application est prête, base de données comprise (readiness)
 * Les deux renvoient la version du code, pour vérifier ce qui est déployé.
 */
export async function GET(req: NextRequest) {
  if (req.nextUrl.searchParams.has("live")) return Response.json({ status: "ok", version });
  try {
    await db.$queryRaw`SELECT 1`;
    return Response.json({ status: "ok", database: "ok", version });
  } catch {
    return Response.json({ status: "error", database: "unreachable", version }, { status: 503 });
  }
}
