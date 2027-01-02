import {
  ALL_ROLES,
  SCHOOL_ROLES,
  isInternalRole,
  type AppRole,
  type InternalRole,
  type SchoolRole,
} from "@/lib/constants/roles";

/**
 * Single role → capability matrix (Blueprint Section 4.1).
 * Used for navigation, route guards and Demo Mode commands. In live mode PostgreSQL RLS and the
 * SECURITY DEFINER workflow functions make the same checks independently.
 */
const OVERSIGHT: InternalRole[] = ["admin", "programme", "ops"];

export type AdminSection =
  | "overview"
  | "schools"
  | "registrations"
  | "mous"
  | "onboarding"
  | "orientation"
  | "mentors"
  | "users"
  | "scorecards"
  | "settings"
  | "audit-log";

const ADMIN_SECTIONS: Record<AdminSection, InternalRole[]> = {
  overview: OVERSIGHT,
  schools: OVERSIGHT,
  registrations: ["admin", "ops"],
  mous: OVERSIGHT,
  onboarding: OVERSIGHT,
  orientation: OVERSIGHT,
  mentors: OVERSIGHT,
  users: ["admin", "ops"],
  scorecards: ["admin", "programme"],
  settings: ["admin"],
  "audit-log": ["admin", "programme"],
};

export function canOpenAdminSection(roles: readonly AppRole[], section: AdminSection): boolean {
  return roles.some((r) => isInternalRole(r) && ADMIN_SECTIONS[section].includes(r));
}

/** Resolve which admin section a path belongs to. Unknown paths fall back to `overview`. */
export function adminSectionFromPath(pathname: string): AdminSection {
  const segment = pathname.split("/")[2] ?? "";
  return segment in ADMIN_SECTIONS ? (segment as AdminSection) : "overview";
}

const CAPABILITIES = {
  "registration.manage": ["admin", "ops"],
  "mou.wording": ["admin"],
  "mou.manage": ["admin", "ops"],
  "mou.decide": ["principal"],
  "orientation.manage": ["admin", "ops"],
  "induction.take": ["principal", "coordinator", "pillar_lead", "teacher"],
  "school.create": ["admin", "ops"],
  "school.edit": ["admin", "ops"],
  "school.onboard": ["ops"],
  "school.activate": ["ops"],
  "mentor.propose": ["ops"],
  "mentor.decide": ["programme"],
  "invitation.manage": ["admin", "ops", "coordinator"],
  "membership.end": ["admin", "ops"],
  "setting.update": ["admin"],
  "team.manage": ["principal", "coordinator"],
  "audit.edit": ["coordinator", "mentor"],
  "audit.sign": ["principal", "mentor"],
  "plan.edit": ["coordinator"],
  "plan.decide": ["principal"],
  "task.close": ["principal", "coordinator", "pillar_lead", "teacher", "mentor", "ops"],
  "task.assign": ["coordinator"],
  "task.event": ["principal", "coordinator"],
  "calendar.block": ["principal", "coordinator"],
  "activity.create": ["coordinator", "pillar_lead", "teacher"],
  "activity.decide": ["principal"],
  "report.review": ["mentor"],
  "evidence.add": ["coordinator", "pillar_lead", "teacher"],
  "evidence.review": ["mentor"],
  "help.write": ["coordinator", "mentor"],
  "help.view": ["admin", "programme", "ops", "mentor", "principal", "coordinator"],
  "lab.log": ["coordinator", "pillar_lead"],
  "checkin.log": ["mentor"],
  "checkin.view": ["admin", "programme", "ops", "mentor", "principal", "coordinator"],
  "visit.log": ["mentor"],
  "visit.agree": ["principal"],
  "action.create": ["mentor", "principal", "coordinator"],
  "recovery.manage": ["mentor", "coordinator"],
  "year.goals": ["principal", "coordinator"],
  "year.start": ["principal", "ops"],
  "scorecard.prepare": ["coordinator"],
  "scorecard.sign": ["principal", "mentor"],
  "scorecard.release": ["programme"],
} as const satisfies Record<string, readonly AppRole[]>;

export type Capability = keyof typeof CAPABILITIES;

export function can(role: AppRole | null | undefined, capability: Capability): boolean {
  return !!role && (CAPABILITIES[capability] as readonly AppRole[]).includes(role);
}

/**
 * Roles a person may invite. Only the Platform Administrator can add FTSI office staff. The same rule
 * is in app.can_invite().
 */
export function invitableRoles(role: AppRole): readonly AppRole[] {
  if (role === "admin") return ALL_ROLES;
  if (role === "ops") return ["mentor", ...SCHOOL_ROLES];
  return role === "coordinator" ? ["pillar_lead", "teacher"] : [];
}

/** Pages inside a school workspace that are not open to every school role. */
const RESTRICTED_SCHOOL_PAGES: Record<string, readonly SchoolRole[]> = {
  approvals: ["principal"],
  // An MOU holds commercial terms.
  mou: ["principal"],
  setup: ["principal", "coordinator"],
  team: ["principal", "coordinator"],
  audit: ["principal", "coordinator", "pillar_lead"],
  lab: ["principal", "coordinator", "pillar_lead"],
  scorecards: ["principal", "coordinator", "pillar_lead"],
  "year-end": ["principal", "coordinator", "pillar_lead"],
  plan: ["principal", "coordinator", "pillar_lead"],
};

/** Merapath oversight and the assigned mentor may read every page except the approval queue. Only the office reads an MOU. */
export function canOpenSchoolPage(role: AppRole, page: string): boolean {
  if (isInternalRole(role)) return page !== "approvals" && !(page === "mou" && role === "mentor");
  const allowed = RESTRICTED_SCHOOL_PAGES[page];
  return !allowed || allowed.includes(role);
}
