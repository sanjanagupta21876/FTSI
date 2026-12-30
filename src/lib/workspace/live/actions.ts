"use server";

import { revalidatePath } from "next/cache";
import { createInvitation, inviteTeachers, resendInvitation } from "@/features/invitations/server";
import { prepareScorecard } from "./scorecard";
import { getSessionContext } from "@/lib/auth/session";
import { saveFailed } from "@/lib/database/save";
import { createServerSupabaseClient } from "@/lib/database/server";
import type { Json } from "@/lib/database/database.types";
import type { Outcome } from "@/lib/outcome";

type Client = NonNullable<Awaited<ReturnType<typeof createServerSupabaseClient>>>;

/** Commands that need more than one database call. Every other command is one protected database function. */
const SERVER_COMMANDS: Record<string, (db: Client, input: unknown) => Promise<Outcome>> = { createInvitation, resendInvitation, inviteTeachers, prepareScorecard };

/**
 * The one live save used by the shared screens. Nothing here is trusted: the database function checks who
 * is signed in, the role they act in, the school, the record's status and every value.
 */
export async function runCommand(name: string, input: unknown, actingRole: string): Promise<Outcome> {
  if (typeof name !== "string" || typeof input !== "object" || input === null || Array.isArray(input)) return { ok: false, message: "Please check the form." };
  const db = await createServerSupabaseClient();
  if (!db) return { ok: false, message: "Database connection is not configured yet." };
  if (!(await getSessionContext())) return { ok: false, message: "Your sign-in has ended. Sign in again to continue." };

  const special = Object.hasOwn(SERVER_COMMANDS, name) ? SERVER_COMMANDS[name] : undefined;
  let outcome: Outcome;
  if (special) outcome = await special(db, input);
  else {
    const { data, error } = await db.rpc("rpc_run", { p_name: name, p: { ...input, actingRole } as Json });
    if (error) {
      const failure = saveFailed(error);
      // Someone else saved first. Show their version, so the person can compare.
      if (!failure.ok && failure.code === "CONFLICT") revalidatePath("/", "layout");
      return { ok: false, message: failure.message };
    }
    outcome = { ok: true, message: data };
  }
  if (outcome.ok) revalidatePath("/", "layout");
  return { ok: outcome.ok, message: outcome.message, ...(outcome.links ? { links: outcome.links } : {}) };
}
