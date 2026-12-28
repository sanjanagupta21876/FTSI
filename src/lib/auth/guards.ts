import { redirect } from "next/navigation";
import { getSessionContext, type SessionContext } from "./session";
import type { InternalRole, SchoolRole } from "@/lib/constants/roles";
import { isSupabaseConfigured } from "@/lib/env";

/**
 * Server-side route guards (Check 1 of Blueprint Chapter 2: role & MFA check).
 * Database RLS provides Check 2 independently.
 */
export async function requireSession(): Promise<SessionContext | null> {
  if (!isSupabaseConfigured()) {
    return null;
  }
  const session = await getSessionContext();
  if (!session) {
    redirect("/sign-in");
  }
  return session;
}

export async function requireInternalRole(
  allowed: InternalRole[],
): Promise<{ session: SessionContext | null; permitted: boolean; mfaRequired: boolean }> {
  if (!isSupabaseConfigured()) {
    return { session: null, permitted: false, mfaRequired: false };
  }
  const session = await requireSession();
  if (!session) {
    return { session: null, permitted: false, mfaRequired: false };
  }
  const hasRole = session.internalRoles.some((r) => allowed.includes(r));
  if (!hasRole) {
    return { session, permitted: false, mfaRequired: false };
  }
  if (session.aal !== "aal2") {
    return { session, permitted: false, mfaRequired: true };
  }
  return { session, permitted: true, mfaRequired: false };
}

export async function requireSchoolAccess(
  schoolId: string,
  allowedSchoolRoles?: SchoolRole[],
): Promise<{ session: SessionContext | null; permitted: boolean }> {
  if (!isSupabaseConfigured()) {
    return { session: null, permitted: false };
  }
  const session = await requireSession();
  if (!session) {
    return { session: null, permitted: false };
  }

  const isInternalOversight =
    session.aal === "aal2" &&
    session.internalRoles.some((r) => r === "admin" || r === "programme" || r === "ops");
  const isAssignedMentor =
    session.aal === "aal2" &&
    session.internalRoles.includes("mentor") &&
    session.assignedSchoolIds.includes(schoolId);
  const memberRole = session.schoolMemberships.find((m) => m.schoolId === schoolId);

  if (isInternalOversight || isAssignedMentor) {
    return { session, permitted: true };
  }
  if (memberRole && (!allowedSchoolRoles || allowedSchoolRoles.includes(memberRole.role))) {
    return { session, permitted: true };
  }
  return { session, permitted: false };
}
