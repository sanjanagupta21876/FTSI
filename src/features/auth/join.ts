"use server";

import { revalidatePath } from "next/cache";
import { ROLE_META, isInternalRole, type AppRole } from "@/lib/constants/roles";
import { createServiceRoleClient } from "@/lib/database/admin";
import { saveFailed } from "@/lib/database/save";
import { createServerSupabaseClient } from "@/lib/database/server";
import { fail, ok, type ActionResult } from "@/lib/errors";
import { logServerError } from "@/lib/logging";
import { invitationProblem, readInvitation } from "./invitation";
import { addRoleSchema, joinSchema, newPasswordSchema } from "./schema";

type Go = ActionResult<{ redirectTo: string }>;
type Client = NonNullable<Awaited<ReturnType<typeof createServerSupabaseClient>>>;

/** Adds the invited role to the signed-in person. The database creates the profile and the role together. */
async function accept(db: Client, token: string, fullName?: string): Promise<Go> {
  const { data, error } = await db.rpc("rpc_accept_invitation", { p_token: token, ...(fullName ? { p_full_name: fullName } : {}) });
  if (error) return fail("RULE_BLOCKED", saveFailed(error).message);
  const added = data as { role: AppRole; schoolId: string | null };
  revalidatePath("/", "layout");
  return ok({ redirectTo: isInternalRole(added.role) ? "/mfa" : ROLE_META[added.role].defaultPath(added.schoolId ?? undefined) });
}

/** A new person: makes the account, signs in and adds the role. */
export async function joinAction(input: unknown): Promise<Go> {
  const parsed = joinSchema.safeParse(input);
  if (!parsed.success) return fail("VALIDATION", parsed.error.issues[0]?.message ?? "Please check the form.");
  const { token, fullName, password } = parsed.data;
  const db = await createServerSupabaseClient();
  if (!db) return fail("UNEXPECTED", "Database connection is not configured yet.");
  // Check the link again here. The page that showed this form may be days old.
  const invitation = await readInvitation(token);
  if (invitation.state !== "open") return fail("RULE_BLOCKED", invitationProblem(invitation.state).message);
  if (invitation.hasAccount) return fail("CONFLICT", "This address already has an account. Refresh the page and sign in to add this role.");

  const { error } = await createServiceRoleClient().auth.admin.createUser({ email: invitation.email, password, email_confirm: true });
  if (error) {
    if (error.code === "weak_password") return fail("VALIDATION", "This password is too easy to guess. Choose a longer or less common one.");
    return fail("UNEXPECTED", "Your account could not be created. Please try again.", { reference: logServerError("joinAction", error) });
  }
  const signedIn = await db.auth.signInWithPassword({ email: invitation.email, password });
  if (signedIn.error) return fail("UNEXPECTED", "Your account is ready. Refresh the page and sign in to finish.", { reference: logServerError("joinAction", signedIn.error) });
  return accept(db, token, fullName);
}

/** Someone who already has an account and is signed in with the invited address. */
export async function addRoleAction(input: unknown): Promise<Go> {
  const parsed = addRoleSchema.safeParse(input);
  if (!parsed.success) return fail("VALIDATION", parsed.error.issues[0]?.message ?? "Please check the link.");
  const db = await createServerSupabaseClient();
  if (!db) return fail("UNEXPECTED", "Database connection is not configured yet.");
  return accept(db, parsed.data.token);
}

export async function setNewPasswordAction(input: unknown): Promise<Go> {
  const parsed = newPasswordSchema.safeParse(input);
  if (!parsed.success) return fail("VALIDATION", parsed.error.issues[0]?.message ?? "Please check the form.");
  const db = await createServerSupabaseClient();
  if (!db) return fail("UNEXPECTED", "Database connection is not configured yet.");
  const { error } = await db.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (error.code === "insufficient_aal") return ok({ redirectTo: "/mfa?next=/new-password" });
    if (error.code === "same_password") return fail("VALIDATION", "Choose a password you have not used here before.");
    if (error.code === "weak_password") return fail("VALIDATION", "This password is too easy to guess. Choose a longer or less common one.");
    return fail("UNEXPECTED", "The password was not changed. Open the link in your email again, or ask for a new one.", { reference: logServerError("setNewPassword", error) });
  }
  // Anyone else signed in to this account must use the new password.
  await db.auth.signOut({ scope: "others" });
  revalidatePath("/", "layout");
  return ok({ redirectTo: "/workspaces" });
}

export async function leaveAccountAction(): Promise<void> {
  await (await createServerSupabaseClient())?.auth.signOut();
  revalidatePath("/", "layout");
}
