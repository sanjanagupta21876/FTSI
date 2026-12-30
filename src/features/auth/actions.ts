"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/database/server";
import { fail, mapPgError, ok, type ActionResult } from "@/lib/errors";
import { getAppUrl } from "@/lib/env";
import { logServerError } from "@/lib/logging";
import { safeNext } from "./next";
import {
  mfaVerifySchema,
  resetPasswordRequestSchema,
  signInSchema,
  updateProfileSchema,
} from "./schema";

export async function signInAction(
  input: unknown,
): Promise<ActionResult<{ redirectTo: string }>> {
  const parsed = signInSchema.safeParse(input);
  if (!parsed.success) {
    return fail("VALIDATION", "Please check your sign-in details.", {
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return fail(
      "UNEXPECTED",
      "Database connection is not configured yet. Add Supabase credentials to .env.local.",
    );
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    return fail("UNAUTHENTICATED", "Incorrect email or password.");
  }

  const next = safeNext(parsed.data.next);
  // An invitation is added first. FTSI staff then complete two-step sign-in before any work page opens.
  if (next.startsWith("/invite/")) return ok({ redirectTo: next });

  // Check if user holds an internal role requiring MFA (Blueprint Section 6.1)
  const { data: internalRoles } = await supabase
    .from("internal_roles")
    .select("role")
    .eq("user_id", data.user.id)
    .eq("is_active", true);

  if ((internalRoles?.length ?? 0) > 0) {
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal?.currentLevel !== "aal2") {
      return ok({ redirectTo: "/mfa" });
    }
  }

  revalidatePath("/", "layout");
  return ok({ redirectTo: next });
}

export async function requestPasswordResetAction(
  input: unknown,
): Promise<ActionResult<{ sent: true }>> {
  const parsed = resetPasswordRequestSchema.safeParse(input);
  if (!parsed.success) {
    return fail("VALIDATION", "Enter a valid email address.", {
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return fail("UNEXPECTED", "Database connection is not configured yet.");
  }

  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${getAppUrl()}/auth/confirm`,
  });

  if (error) {
    const reference = logServerError("requestPasswordReset", error);
    return fail("UNEXPECTED", "Could not send a reset email right now.", { reference });
  }

  // Always return neutral success message to avoid account enumeration
  return ok({ sent: true });
}

export async function verifyMfaCodeAction(
  input: unknown,
): Promise<ActionResult<{ redirectTo: string }>> {
  const parsed = mfaVerifySchema.safeParse(input);
  if (!parsed.success) {
    return fail("VALIDATION", "Enter a valid 6-digit authenticator code.", {
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return fail("UNEXPECTED", "Database connection is not configured yet.");
  }

  const { error } = await supabase.auth.mfa.challengeAndVerify({
    factorId: parsed.data.factorId,
    code: parsed.data.code,
  });

  if (error) {
    return fail("VALIDATION", "The verification code was not accepted. Try the latest code.");
  }

  revalidatePath("/", "layout");
  return ok({ redirectTo: safeNext(parsed.data.next) });
}

export async function updateMyProfileAction(
  input: unknown,
): Promise<ActionResult<{ updated: true }>> {
  const parsed = updateProfileSchema.safeParse(input);
  if (!parsed.success) {
    return fail("VALIDATION", "Please review your profile details.", {
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return fail("UNEXPECTED", "Database connection is not configured yet.");
  }

  // Calls protected RPC function (Blueprint Section 2.2 rule 2 & 3)
  const { error } = await supabase.rpc("rpc_update_my_profile", {
    p_full_name: parsed.data.fullName,
    p_phone: parsed.data.phone || null,
    p_digest_enabled: parsed.data.digestEnabled,
  });

  if (error) {
    return mapPgError(error);
  }

  revalidatePath("/profile");
  return ok({ updated: true });
}

export async function signOutAction() {
  const supabase = await createServerSupabaseClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
  redirect("/sign-in");
}
