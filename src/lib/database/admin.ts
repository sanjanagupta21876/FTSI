import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

/**
 * Server-only privileged client using SUPABASE_SERVICE_ROLE_KEY.
 * Blueprint Section 2.2 rule 4: ONLY for scheduled jobs (/api/jobs/daily)
 * and account/invitation provisioning — NEVER imported in pages or client components.
 */
export function createServiceRoleClient() {
  if (typeof window !== "undefined") {
    throw new Error("createServiceRoleClient cannot be used in browser code.");
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!url || !serviceKey) {
    throw new Error("Server-only Supabase service credentials are not configured.");
  }

  return createClient<Database>(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
