import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * Health endpoint, public and unauthenticated so a platform probe can reach it.
 *
 * Two levels, deliberately separated:
 *
 *   GET /api/health          liveness  — is this process able to serve at all?
 *   GET /api/health?deep=1   readiness — can it also reach the database?
 *
 * The default is liveness on purpose. A platform health check that fails when
 * the database is briefly unreachable (a paused free-tier project, a Supabase
 * maintenance window) will keep restarting a perfectly healthy process and turn
 * a short outage into a long one. Dependency checks belong in monitoring, where
 * a failure pages someone instead of cycling the service.
 *
 * The response carries nothing sensitive: no versions, hostnames or counts.
 */

// Never prerendered, never cached — a stale "ok" is worse than no answer.
export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE = {
  "cache-control": "no-store, no-cache, must-revalidate",
} as const;

const DB_TIMEOUT_MS = 4000;

async function checkDatabase(): Promise<{ ok: boolean; latencyMs: number }> {
  const started = Date.now();
  try {
    await Promise.race([
      prisma.$queryRaw`SELECT 1`,
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error("timeout")), DB_TIMEOUT_MS),
      ),
    ]);
    return { ok: true, latencyMs: Date.now() - started };
  } catch {
    return { ok: false, latencyMs: Date.now() - started };
  }
}

export async function GET(request: Request) {
  const deep = new URL(request.url).searchParams.get("deep") === "1";

  const body: Record<string, unknown> = {
    status: "ok",
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
  };

  if (!deep) {
    return NextResponse.json(body, { headers: NO_STORE });
  }

  const database = await checkDatabase();
  body.database = database;
  body.status = database.ok ? "ok" : "degraded";

  return NextResponse.json(body, {
    status: database.ok ? 200 : 503,
    headers: NO_STORE,
  });
}

/** Lets a probe check liveness without transferring a body. */
export async function HEAD() {
  return new NextResponse(null, { status: 200, headers: NO_STORE });
}
