/**
 * Eight Release 1 roles and permission helpers (Blueprint Chapter 4).
 */
export type InternalRole = "admin" | "programme" | "ops" | "mentor";
export type SchoolRole = "principal" | "coordinator" | "pillar_lead" | "teacher";
export type AppRole = InternalRole | SchoolRole;

export const INTERNAL_ROLES: readonly InternalRole[] = [
  "admin",
  "programme",
  "ops",
  "mentor",
] as const;

export const SCHOOL_ROLES: readonly SchoolRole[] = [
  "principal",
  "coordinator",
  "pillar_lead",
  "teacher",
] as const;

export const ALL_ROLES: readonly AppRole[] = [...INTERNAL_ROLES, ...SCHOOL_ROLES];

export type RoleMeta = {
  key: AppRole;
  label: string;
  shortLabel: string;
  scope: string;
  requiresMfa: boolean;
  defaultPath: (schoolId?: string) => string;
};

export const ROLE_META: Record<AppRole, RoleMeta> = {
  admin: {
    key: "admin",
    label: "Platform Administrator",
    shortLabel: "Admin",
    scope: "All schools, accounts and settings",
    requiresMfa: true,
    defaultPath: () => "/admin",
  },
  programme: {
    key: "programme",
    label: "Programme Director",
    shortLabel: "Director",
    scope: "All schools; approves mentor assignments and releases scores",
    requiresMfa: true,
    defaultPath: () => "/admin",
  },
  ops: {
    key: "ops",
    label: "Programme Operations",
    shortLabel: "Operations",
    scope: "School setup, onboarding and overdue tracking",
    requiresMfa: true,
    defaultPath: () => "/admin",
  },
  mentor: {
    key: "mentor",
    label: "FTSI Mentor",
    shortLabel: "Mentor",
    scope: "Assigned schools during active assignment dates",
    requiresMfa: true,
    defaultPath: () => "/mentor",
  },
  principal: {
    key: "principal",
    label: "Principal",
    shortLabel: "Principal",
    scope: "Own school oversight, approvals and sign-off",
    requiresMfa: false,
    defaultPath: (schoolId) => (schoolId ? `/school/${schoolId}` : "/workspaces"),
  },
  coordinator: {
    key: "coordinator",
    label: "FTSI Coordinator",
    shortLabel: "Coordinator",
    scope: "Own school implementation coordination",
    requiresMfa: false,
    defaultPath: (schoolId) => (schoolId ? `/school/${schoolId}` : "/workspaces"),
  },
  pillar_lead: {
    key: "pillar_lead",
    label: "Pillar Lead",
    shortLabel: "Pillar Lead",
    scope: "Own school; edits assigned pillars (max two)",
    requiresMfa: false,
    defaultPath: (schoolId) => (schoolId ? `/school/${schoolId}` : "/workspaces"),
  },
  teacher: {
    key: "teacher",
    label: "Teacher",
    shortLabel: "Teacher",
    scope: "Own school; creates and reports own activities",
    requiresMfa: false,
    defaultPath: (schoolId) => (schoolId ? `/school/${schoolId}` : "/workspaces"),
  },
};

export function isInternalRole(role: AppRole): role is InternalRole {
  return (INTERNAL_ROLES as readonly string[]).includes(role);
}

export type WorkspaceOption = {
  id: string;
  role: AppRole;
  schoolId: string | null;
  schoolName: string | null;
  label: string;
  href: string;
};
