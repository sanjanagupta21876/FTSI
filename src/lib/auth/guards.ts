import { redirect } from "next/navigation";
import { getSessionContext, type SessionContext } from "./session";
import { can, type Capability } from "./permissions";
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
  const isMember = session.schoolMemberships.some(
    (m) => m.schoolId === schoolId && (!allowedSchoolRoles || allowedSchoolRoles.includes(m.role)),
  );

  return { session, permitted: isInternalOversight || isAssignedMentor || isMember };
}

/**
 * Whether the signed-in person holds a capability. Merapath roles count only after two-step sign-in,
 * and a school role counts only for its own school.
 */
export function sessionCan(session: SessionContext, capability: Capability, schoolId?: string): boolean {
  return (
    (session.aal === "aal2" && session.internalRoles.some((r) => can(r, capability))) ||
    session.schoolMemberships.some((m) => m.schoolId === schoolId && can(m.role, capability))
  );
}
