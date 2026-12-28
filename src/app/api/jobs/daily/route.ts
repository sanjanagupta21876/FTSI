import { NextResponse } from "next/server";
import crypto from "node:crypto";

/**
 * POST /api/jobs/daily (Blueprint Section 9.3 & 10.2)
 * Protected by CRON_JOB_SECRET header using timing-safe comparison.
 * Runs at 07:00 IST Monday-Saturday once scheduled in Vercel Cron.
 */
export async function POST(request: Request) {
  const expectedSecret = process.env.CRON_JOB_SECRET?.trim();
  const provided = request.headers.get("x-cron-secret")?.trim() ?? "";

  if (!expectedSecret) {
    return NextResponse.json(
      { ok: false, message: "CRON_JOB_SECRET is not configured." },
      { status: 503 },
    );
  }

  const a = Buffer.from(provided);
  const b = Buffer.from(expectedSecret);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return NextResponse.json({ ok: false, message: "Unauthorized." }, { status: 401 });
  }

  // Phase 5 connects overdue detection, membership expiry sweep, notification dedupe & email digest.
  return NextResponse.json({
    ok: true,
    ranAt: new Date().toISOString(),
    status: "scheduled_endpoint_ready",
  });
}
