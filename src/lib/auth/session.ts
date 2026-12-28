import { createServerSupabaseClient } from "@/lib/database/server";
import {
  ROLE_META,
  type InternalRole,
  type SchoolRole,
  type WorkspaceOption,
} from "@/lib/constants/roles";

export type SessionContext = {
  userId: string;
  email: string;
  fullName: string;
  phone: string | null;
  digestEnabled: boolean;
  aal: "aal1" | "aal2";
  internalRoles: InternalRole[];
  schoolMemberships: Array<{
    id: string;
    schoolId: string;
    schoolName: string;
    role: SchoolRole;
  }>;
  assignedSchoolIds: string[];
  workspaces: WorkspaceOption[];
  unreadNotifications: number;
};

/**
 * Resolve the signed-in user's profile, active internal roles, school memberships,
 * MFA assurance level, and workspace switching list directly from Supabase.
 */
export async function getSessionContext(): Promise<SessionContext | null> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return null;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  const aal: "aal1" | "aal2" = aalData?.currentLevel === "aal2" ? "aal2" : "aal1";

  const today = new Date().toISOString().slice(0, 10);

  const [
    profileRes,
    internalRolesRes,
    membershipsRes,
    mentorAssignmentsRes,
    unreadRes,
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, email, phone, digest_enabled")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("internal_roles")
      .select("role, starts_on, ends_on, is_active")
      .eq("user_id", user.id)
      .eq("is_active", true),
    supabase
      .from("school_memberships")
      .select("id, school_id, role, starts_on, ends_on, status")
      .eq("user_id", user.id)
      .eq("status", "active"),
    supabase
      .from("mentor_assignments")
      .select("school_id, starts_on, ends_on, status")
      .eq("mentor_id", user.id)
      .eq("status", "active"),
    supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .is("read_at", null),
  ]);

  const internalRoles = (internalRolesRes.data ?? [])
    .filter((r) => r.starts_on <= today && (!r.ends_on || r.ends_on >= today))
    .map((r) => r.role);

  const activeMemberships = (membershipsRes.data ?? []).filter(
    (m) => m.starts_on <= today && (!m.ends_on || m.ends_on >= today),
  );

  const assignedSchoolIds = (mentorAssignmentsRes.data ?? [])
    .filter((a) => a.starts_on <= today && (!a.ends_on || a.ends_on >= today))
    .map((a) => a.school_id);

  // Fetch school names for active memberships
  const schoolIds = Array.from(new Set(activeMemberships.map((m) => m.school_id)));
  const schoolNameMap = new Map<string, string>();
  if (schoolIds.length > 0) {
    const { data: schoolsData } = await supabase
      .from("schools")
      .select("id, name")
      .in("id", schoolIds);
    for (const s of schoolsData ?? []) {
      schoolNameMap.set(s.id, s.name);
    }
  }

  const schoolMemberships = activeMemberships.map((m) => ({
    id: m.id,
    schoolId: m.school_id,
    schoolName: schoolNameMap.get(m.school_id) ?? "Assigned school",
    role: m.role,
  }));

  const workspaces: WorkspaceOption[] = [
    ...internalRoles.map((role) => ({
      id: `internal:${role}`,
      role,
      schoolId: null,
      schoolName: null,
      label: ROLE_META[role].label,
      href: ROLE_META[role].defaultPath(),
    })),
    ...schoolMemberships.map((m) => ({
      id: `school:${m.schoolId}:${m.role}`,
      role: m.role,
      schoolId: m.schoolId,
      schoolName: m.schoolName,
      label: `${ROLE_META[m.role].label} — ${m.schoolName}`,
      href: ROLE_META[m.role].defaultPath(m.schoolId),
    })),
  ];

  return {
    userId: user.id,
    email: profileRes.data?.email ?? user.email ?? "",
    fullName: profileRes.data?.full_name ?? user.email?.split("@")[0] ?? "User",
    phone: profileRes.data?.phone ?? null,
    digestEnabled: profileRes.data?.digest_enabled ?? true,
    aal,
    internalRoles,
    schoolMemberships,
    assignedSchoolIds,
    workspaces,
    unreadNotifications: unreadRes.count ?? 0,
  };
}
