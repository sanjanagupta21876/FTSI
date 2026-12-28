import { createBrowserClient } from "@supabase/ssr";
import { getPublicSupabaseEnv } from "@/lib/env";
import type { Database } from "./database.types";

/**
 * Browser Supabase client — strictly uses the user's anon key & session cookie.
 * RLS enforces school-level isolation on every query.
 */
export function createBrowserSupabaseClient() {
  const { url, anonKey, isConfigured } = getPublicSupabaseEnv();
  if (!isConfigured) {
    throw new Error("Supabase environment variables are not configured.");
  }
  return createBrowserClient<Database>(url, anonKey);
}
