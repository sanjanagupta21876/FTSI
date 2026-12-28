import type { NavItem } from "@/components/shared/app-shell";
import { canOpenAdminSection, canOpenSchoolPage } from "@/lib/auth/permissions";
import { isInternalRole, type AppRole, type InternalRole } from "@/lib/constants/roles";

/** Navigation is derived from the same permission matrix as the route guards. */
const ADMIN_ITEMS: Array<NavItem & { section: Parameters<typeof canOpenAdminSection>[1] }> = [
  { section: "overview", label: "Dashboard", href: "/admin", icon: "dashboard", exact: true },
  { section: "schools", label: "Schools", href: "/admin/schools", icon: "schools" },
  { section: "mentors", label: "Mentor assignments", href: "/admin/mentors", icon: "mentors" },
  { section: "users", label: "People and invitations", href: "/admin/users", icon: "users" },
  { section: "scorecards", label: "Scorecard release", href: "/admin/scorecards", icon: "scorecards" },
  { section: "audit-log", label: "Audit log", href: "/admin/audit-log", icon: "audit-log" },
  { section: "settings", label: "Settings", href: "/admin/settings", icon: "settings" },
];

export function getInternalNavItems(roles: InternalRole[]): NavItem[] {
  return ADMIN_ITEMS.filter((i) => canOpenAdminSection(roles, i.section)).map(
    ({ label, href, icon, exact }) => ({ label, href, icon, exact }),
  );
}

export function getMentorNavItems(): NavItem[] {
  return [
    { label: "Assigned schools", href: "/mentor", icon: "dashboard", exact: true },
    { label: "Review queue", href: "/mentor/reviews", icon: "reviews" },
  ];
}

const SCHOOL_ITEMS: Array<{ page: string; label: string; icon: NavItem["icon"] }> = [
  { page: "approvals", label: "Approvals", icon: "approvals" },
  { page: "audit", label: "Readiness audit", icon: "audit" },
  { page: "plan", label: "Annual plan", icon: "plan" },
  { page: "activities", label: "Activities", icon: "activities" },
  { page: "calendar", label: "Calendar", icon: "calendar" },
  { page: "evidence", label: "Evidence", icon: "evidence" },
  { page: "lab", label: "Lab use", icon: "lab" },
  { page: "actions", label: "Actions and mentoring", icon: "actions" },
  { page: "scorecards", label: "Scorecards", icon: "scorecards" },
  { page: "team", label: "Team and classes", icon: "team" },
];

export function getSchoolNavItems(schoolId: string, role: AppRole): NavItem[] {
  const base = `/school/${schoolId}`;
  const back: NavItem[] = !isInternalRole(role)
    ? []
    : role === "mentor"
      ? [{ label: "Back to mentor workspace", href: "/mentor", icon: "back", exact: true }]
      : [{ label: "Back to programme", href: "/admin", icon: "back", exact: true }];
  return [
    ...back,
    { label: "School dashboard", href: base, icon: "dashboard", exact: true },
    ...SCHOOL_ITEMS.filter((i) => canOpenSchoolPage(role, i.page)).map((i) => ({
      label: i.label,
      href: `${base}/${i.page}`,
      icon: i.icon,
    })),
  ];
}
