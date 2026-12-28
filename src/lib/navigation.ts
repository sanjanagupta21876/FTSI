import type { NavItem } from "@/components/shared/app-shell";
import type { InternalRole, SchoolRole } from "@/lib/constants/roles";

/**
 * Role-specific navigation builders (Blueprint Chapter 4 & Section 8.1).
 * Never shows every module to every user.
 */

export function getInternalNavItems(roles: InternalRole[]): NavItem[] {
  const isAdmin = roles.includes("admin");
  const isProgramme = roles.includes("programme");
  const isOps = roles.includes("ops");
  const isMentor = roles.includes("mentor");

  const items: NavItem[] = [];

  if (isAdmin || isProgramme || isOps) {
    items.push({ label: "Overview", href: "/admin", icon: "dashboard", exact: true });
    items.push({ label: "Schools", href: "/admin/schools", icon: "schools" });
  }

  if (isOps || isProgramme) {
    items.push({ label: "Mentor allocation", href: "/admin/mentors", icon: "mentors" });
  }

  if (isAdmin || isOps) {
    items.push({ label: "Users & invitations", href: "/admin/users", icon: "users" });
  }

  if (isProgramme || isAdmin) {
    items.push({ label: "Score release", href: "/admin/scorecards", icon: "scorecards" });
  }

  if (isAdmin) {
    items.push({ label: "Settings & data", href: "/admin/settings", icon: "settings" });
  }

  if (isAdmin || isProgramme) {
    items.push({ label: "Audit log", href: "/admin/audit-log", icon: "audit-log" });
  }

  if (isMentor && !isAdmin && !isProgramme && !isOps) {
    return getMentorNavItems();
  }

  return items;
}

export function getMentorNavItems(): NavItem[] {
  return [
    { label: "Assigned schools", href: "/mentor", icon: "dashboard", exact: true },
    { label: "Review queue", href: "/mentor/reviews", icon: "reviews" },
  ];
}

export function getSchoolNavItems(schoolId: string, role: SchoolRole): NavItem[] {
  const base = `/school/${schoolId}`;
  const items: NavItem[] = [
    { label: "Overview", href: base, icon: "dashboard", exact: true },
  ];

  switch (role) {
    case "principal":
      items.push(
        { label: "Approvals", href: `${base}/approvals`, icon: "approvals" },
        { label: "Team & classes", href: `${base}/team`, icon: "team" },
        { label: "Readiness audit", href: `${base}/audit`, icon: "audit" },
        { label: "Year plan", href: `${base}/plan`, icon: "plan" },
        { label: "Calendar", href: `${base}/calendar`, icon: "calendar" },
        { label: "Evidence index", href: `${base}/evidence`, icon: "evidence" },
        { label: "Actions & recovery", href: `${base}/actions`, icon: "actions" },
        { label: "Scorecards", href: `${base}/scorecards/q1`, icon: "scorecards" },
      );
      break;

    case "coordinator":
      items.push(
        { label: "Team & classes", href: `${base}/team`, icon: "team" },
        { label: "Readiness audit", href: `${base}/audit`, icon: "audit" },
        { label: "Year plan", href: `${base}/plan`, icon: "plan" },
        { label: "Calendar", href: `${base}/calendar`, icon: "calendar" },
        { label: "Evidence pack", href: `${base}/evidence`, icon: "evidence" },
        { label: "Lab log", href: `${base}/lab`, icon: "lab" },
        { label: "Actions & recovery", href: `${base}/actions`, icon: "actions" },
        { label: "Scorecards", href: `${base}/scorecards/q1`, icon: "scorecards" },
      );
      break;

    case "pillar_lead":
      items.push(
        { label: "Year plan", href: `${base}/plan`, icon: "plan" },
        { label: "Calendar", href: `${base}/calendar`, icon: "calendar" },
        { label: "Evidence", href: `${base}/evidence`, icon: "evidence" },
        { label: "Lab log", href: `${base}/lab`, icon: "lab" },
        { label: "Actions", href: `${base}/actions`, icon: "actions" },
        { label: "Scorecards", href: `${base}/scorecards/q1`, icon: "scorecards" },
      );
      break;

    case "teacher":
      items.push(
        { label: "Calendar & activities", href: `${base}/calendar`, icon: "calendar" },
        { label: "Evidence links", href: `${base}/evidence`, icon: "evidence" },
        { label: "My actions", href: `${base}/actions`, icon: "actions" },
      );
      break;
  }

  return items;
}
