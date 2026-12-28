import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/env";
import { createServerSupabaseClient } from "@/lib/database/server";

/**
 * GET /api/health (Blueprint Section 9.3)
 * Reports application and database reachability without exposing private details.
 */
export async function GET() {
  const configured = isSupabaseConfigured();
  let database: "ok" | "unconfigured" | "unreachable" = "unconfigured";

  if (configured) {
    try {
      const supabase = await createServerSupabaseClient();
      const { error } = await supabase!.from("pillars").select("id").limit(1);
      database = error ? "unreachable" : "ok";
    } catch {
      database = "unreachable";
    }
  }

  return NextResponse.json(
    {
      status: database === "unreachable" ? "degraded" : "ok",
      database,
      timestamp: new Date().toISOString(),
    },
    { status: database === "unreachable" ? 503 : 200 },
  );
}
