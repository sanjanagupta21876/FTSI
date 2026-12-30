import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { LiveWorkspace } from "@/components/workspace/live";
import { NoPermissionState } from "@/components/shared/states";
import { requireInternalRole, requireSchoolAccess } from "@/lib/auth/guards";
import { canOpenAdminSection, canOpenSchoolPage, type AdminSection } from "@/lib/auth/permissions";
import type { SessionContext } from "@/lib/auth/session";
import { SCHOOL_ROLES, type AppRole } from "@/lib/constants/roles";
import { isSupabaseConfigured } from "@/lib/env";
import { loadWorkspace } from "./load";

/** The role a person acts in. Someone with several roles in one school uses the widest. */
export function schoolRole(session: SessionContext, schoolId: string): AppRole | undefined {
  const own = session.schoolMemberships.filter((m) => m.schoolId === schoolId).map((m) => m.role);
  const role = SCHOOL_ROLES.find((r) => own.includes(r));
  if (role || session.aal !== "aal2") return role;
  if (session.internalRoles.includes("mentor") && session.assignedSchoolIds.includes(schoolId)) return "mentor";
  return officeRole(session);
}
const officeRole = (session: SessionContext) => (["admin", "programme", "ops"] as const).find((r) => session.internalRoles.includes(r));

/** One school page: checks the person and the page, then reads that school only. */
export async function LiveSchool({ schoolId, page = "", children }: { schoolId: string; page?: string; children: React.ReactNode }) {
  // The layout explains a missing connection.
  if (!isSupabaseConfigured()) return null;
  const { session, permitted } = await requireSchoolAccess(schoolId);
  const role = session && permitted ? schoolRole(session, schoolId) : undefined;
  if (!session || !role || !canOpenSchoolPage(role, page)) return <NoPermissionState backHref={role ? `/school/${schoolId}` : "/workspaces"} backLabel={role ? "Back to school" : "Go to your workspaces"} />;
  const loaded = await loadWorkspace(session, { userId: session.userId, role, schoolId }, schoolId, (await cookies()).get("ftsi_year")?.value);
  return <LiveWorkspace {...loaded}>{children}</LiveWorkspace>;
}

/** An FTSI office page, across schools. */
export async function LiveOffice({ section, children }: { section: AdminSection; children: React.ReactNode }) {
  if (!isSupabaseConfigured()) return null;
  const { session, permitted, mfaRequired } = await requireInternalRole(["admin", "programme", "ops"]);
  if (mfaRequired) redirect("/mfa");
  const role = session && permitted ? (["admin", "programme", "ops"] as const).find((r) => session.internalRoles.includes(r) && canOpenAdminSection([r], section)) : undefined;
  if (!session || !role) return <NoPermissionState backHref="/admin" backLabel="Go to your home page" />;
  return <LiveWorkspace {...(await loadWorkspace(session, { userId: session.userId, role, schoolId: null }))}>{children}</LiveWorkspace>;
}

/** A mentor page: the schools assigned to this mentor, or one of them. */
export async function LiveMentor({ schoolId, children }: { schoolId?: string; children: React.ReactNode }) {
  if (!isSupabaseConfigured()) return null;
  const { session, permitted, mfaRequired } = await requireInternalRole(["mentor"]);
  if (mfaRequired) redirect("/mfa");
  if (!session || !permitted || (schoolId && !session.assignedSchoolIds.includes(schoolId))) return <NoPermissionState backHref="/mentor" backLabel="Go to your schools" />;
  return <LiveWorkspace {...(await loadWorkspace(session, { userId: session.userId, role: "mentor", schoolId: null }, schoolId))}>{children}</LiveWorkspace>;
}
