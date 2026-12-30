import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/database/server";
import { getAppUrl } from "@/lib/env";

/** Opened from the password email. Turns its one-time code into a signed-in session, then asks for a new password. */
export async function GET(request: NextRequest) {
  const db = await createServerSupabaseClient();
  const code = request.nextUrl.searchParams.get("code");
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const result = !db ? null
    : code ? await db.auth.exchangeCodeForSession(code)
    : tokenHash ? await db.auth.verifyOtp({ type: "recovery", token_hash: tokenHash })
    : null;
  return NextResponse.redirect(new URL(result && !result.error ? "/new-password" : "/sign-in?notice=link", getAppUrl()));
}
