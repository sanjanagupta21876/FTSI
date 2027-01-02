import type { NavItem } from "@/components/shared/app-shell";
import { canOpenAdminSection, canOpenSchoolPage } from "@/lib/auth/permissions";
import { isInternalRole, type AppRole, type InternalRole } from "@/lib/constants/roles";

/** Navigation is derived from the same permission matrix as the route guards. */
const ADMIN_ITEMS: Array<NavItem & { section: Parameters<typeof canOpenAdminSection>[1] }> = [
  { section: "overview", label: "Home", href: "/admin", icon: "dashboard", exact: true },
  { section: "schools", group: "Programme", label: "Schools", href: "/admin/schools", icon: "schools" },
  { section: "registrations", group: "Programme", label: "Registrations", href: "/admin/registrations", icon: "registrations" },
  { section: "mous", group: "Programme", label: "MOUs", href: "/admin/mous", icon: "mou" },
  { section: "onboarding", group: "Programme", label: "Onboarding progress", shortLabel: "Onboarding", href: "/admin/onboarding", icon: "onboarding" },
  { section: "orientation", group: "Programme", label: "Orientation sessions", shortLabel: "Orientation", href: "/admin/orientation", icon: "induction" },
  { section: "mentors", group: "Programme", label: "Mentor assignments", shortLabel: "Mentors", href: "/admin/mentors", icon: "mentors" },
  { section: "scorecards", group: "Programme", label: "Scorecard release", shortLabel: "Scorecards", href: "/admin/scorecards", icon: "scorecards" },
  { section: "users", group: "Platform", label: "People and invitations", shortLabel: "People", href: "/admin/users", icon: "users" },
  { section: "audit-log", group: "Platform", label: "Audit log", href: "/admin/audit-log", icon: "audit-log" },
  { section: "settings", group: "Platform", label: "Settings", href: "/admin/settings", icon: "settings" },
];

export function getInternalNavItems(roles: InternalRole[]): NavItem[] {
  return ADMIN_ITEMS.filter((i) => canOpenAdminSection(roles, i.section)).map(({ label, shortLabel, href, icon, exact, group }) => ({ label, shortLabel, href, icon, exact, group }));
}

export function getMentorNavItems(counts: { reviews?: number } = {}): NavItem[] {
  return [
    { label: "Schools", href: "/mentor", icon: "schools", exact: true },
    { label: "Review queue", shortLabel: "Reviews", href: "/mentor/reviews", icon: "reviews", count: counts.reviews },
  ];
}

const SCHOOL_ITEMS: Array<Pick<NavItem, "group" | "label" | "shortLabel" | "icon"> & { page: string }> = [
  { page: "approvals", label: "Approvals", icon: "approvals" },
  { page: "tasks", label: "My tasks", icon: "tasks" },
  { page: "audit", group: "Plan", label: "Readiness audit", icon: "audit" },
  { page: "plan", group: "Plan", label: "Year plan", icon: "plan" },
  { page: "calendar", group: "Plan", label: "Calendar", icon: "calendar" },
  { page: "activities", group: "Do", label: "Activities", icon: "activities" },
  { page: "lab", group: "Do", label: "Lab use", icon: "lab" },
  { page: "evidence", group: "Prove", label: "Evidence", icon: "evidence" },
  { page: "scorecards", group: "Prove", label: "Scorecards", icon: "scorecards" },
  { page: "year-end", group: "Prove", label: "Year end", icon: "year-end" },
  { page: "actions", group: "School", label: "Mentor and actions", icon: "actions" },
  { page: "team", group: "School", label: "Team and classes", icon: "team" },
  { page: "induction", group: "School", label: "Induction", icon: "induction" },
  { page: "mou", group: "School", label: "MOU", icon: "mou" },
];

export function getSchoolNavItems(schoolId: string, role: AppRole, counts: { approvals?: number } = {}): NavItem[] {
  const base = `/school/${schoolId}`;
  return [
    { label: "Home", href: base, icon: "dashboard", exact: true },
    ...SCHOOL_ITEMS.filter((i) => canOpenSchoolPage(role, i.page)).map(({ page, ...item }) => ({
      ...item,
      href: `${base}/${page}`,
      ...(page === "approvals" ? { count: counts.approvals } : {}),
    })),
  ];
}

/** Where Merapath staff and mentors return to after opening a school. */
export function backToSchools(role: AppRole): string | undefined {
  if (!isInternalRole(role)) return undefined;
  return role === "mentor" ? "/mentor" : "/admin/schools";
}

const BOTTOM_PAGES: Partial<Record<AppRole, string[]>> = {
  teacher: ["", "activities", "calendar", "evidence"],
  pillar_lead: ["", "activities", "calendar", "evidence"],
  coordinator: ["", "calendar", "activities", "evidence"],
  principal: ["", "approvals", "scorecards", "calendar"],
};

/**
 * Up to four links for the bar at the bottom of a phone screen, chosen by role. Links are picked from
 * the menu the person already has, so this never opens a page that the menu hides.
 */
export function getBottomNavItems(role: AppRole, items: NavItem[], unreadNotifications = 0): NavItem[] {
  if (role === "mentor")
    return [
      ...getMentorNavItems(),
      { label: "Notifications", href: "/notifications", icon: "notifications", count: unreadNotifications },
      { label: "Profile", href: "/profile", icon: "profile" },
    ];
  const home = items.find((i) => i.exact)?.href ?? "";
  const pages = BOTTOM_PAGES[role];
  if (!pages) return items.slice(0, 4);
  return pages.flatMap((page) => items.find((i) => i.href === (page ? `${home}/${page}` : home)) ?? []);
}
