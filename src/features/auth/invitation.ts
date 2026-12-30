import "server-only";
import type { AppRole } from "@/lib/constants/roles";
import { createServerSupabaseClient } from "@/lib/database/server";
import { logServerError } from "@/lib/logging";

export type Invitation =
  | { state: "open"; email: string; fullName: string | null; role: AppRole; schoolName: string | null; hasAccount: boolean }
  | { state: "used" | "expired" | "cancelled" | "unknown" };

/** Asks the database about the link. Only its hash is stored, so a changed link is simply unknown. */
export async function readInvitation(token: string): Promise<Invitation> {
  const db = await createServerSupabaseClient();
  const { data, error } = (await db?.rpc("rpc_read_invitation", { p_token: token })) ?? { data: null, error: null };
  if (error) throw new Error(`Could not check the invitation (${logServerError("readInvitation", error)}).`);
  return (data as Invitation | null) ?? { state: "unknown" };
}

export function invitationProblem(state: Exclude<Invitation["state"], "open">): { title: string; message: string } {
  const again = "Ask the person who invited you to send it again.";
  switch (state) {
    case "used": return { title: "This invitation was already used", message: "Each link works once. If you have joined, sign in with your email address and password." };
    case "expired": return { title: "This invitation has expired", message: `Links work for 7 days. ${again}` };
    case "cancelled": return { title: "This invitation was cancelled", message: "Ask the person who invited you, or FTSI, for a new one." };
    case "unknown": return { title: "This link is not correct", message: `Part of it may be missing, or a newer link was sent. Copy the whole link from the latest message. ${again}` };
  }
}
