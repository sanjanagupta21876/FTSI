/**
 * Public runtime environment reader.
 * Strictly NEVER reads SUPABASE_SERVICE_ROLE_KEY or server secrets here.
 */
export function getPublicSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";

  const isPlaceholder =
    !url ||
    !anonKey ||
    url.includes("your-project-ref") ||
    anonKey.includes("your-supabase-anon-key");

  return {
    url,
    anonKey,
    isConfigured: !isPlaceholder && url.startsWith("http"),
  };
}

export function getAppUrl(): string {
  return process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000";
}

export function isSupabaseConfigured(): boolean {
  return getPublicSupabaseEnv().isConfigured;
}

/**
 * Isolated Demo Mode flag.
 * Active ONLY when explicitly opted in via NEXT_PUBLIC_DEMO_MODE=true
 * AND real Supabase credentials are not configured.
 * Never weakens production auth or RLS when Supabase is connected.
 */
export function isDemoMode(): boolean {
  const explicitDemo = process.env.NEXT_PUBLIC_DEMO_MODE?.trim().toLowerCase() === "true";
  return explicitDemo && !isSupabaseConfigured();
}
