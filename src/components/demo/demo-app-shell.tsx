"use client";

import { AppShell } from "@/components/shared/app-shell";
import { useDemo } from "@/lib/demo/store";
import { getInternalNavItems, getMentorNavItems, getSchoolNavItems } from "@/lib/navigation";
import type { InternalRole, SchoolRole } from "@/lib/constants/roles";

export function DemoAppShell({
  scope,
  schoolId,
  children,
}: {
  scope: "admin" | "mentor" | "school";
  schoolId?: string;
  children: React.ReactNode;
}) {
  const { state, getSchoolName } = useDemo();
  const unread = state.notifications.filter((n) => !n.readAt).length;

  const demoWorkspaces = [
    { id: "d-admin", role: "admin" as const, schoolId: null, schoolName: null, label: "Platform Administrator", href: "/admin" },
    { id: "d-prog", role: "programme" as const, schoolId: null, schoolName: null, label: "Programme Director", href: "/admin/scorecards" },
    { id: "d-ops", role: "ops" as const, schoolId: null, schoolName: null, label: "Programme Operations", href: "/admin/schools" },
    { id: "d-mentor", role: "mentor" as const, schoolId: null, schoolName: null, label: "FTSI Mentor", href: "/mentor" },
    { id: "d-prin", role: "principal" as const, schoolId: "sch-horizon", schoolName: "Horizon Public School", label: "Principal — Horizon", href: "/school/sch-horizon" },
    { id: "d-coord", role: "coordinator" as const, schoolId: "sch-horizon", schoolName: "Horizon Public School", label: "Coordinator — Horizon", href: "/school/sch-horizon" },
  ];

  if (scope === "admin") {
    const activeInternal: InternalRole =
      state.activeRole === "programme" || state.activeRole === "ops" || state.activeRole === "admin"
        ? state.activeRole
        : "admin";
    const user =
      activeInternal === "programme"
        ? state.users[1]
        : activeInternal === "ops"
          ? state.users[2]
          : state.users[0];

    return (
      <AppShell
        navItems={getInternalNavItems(["admin", "programme", "ops"])}
        role={activeInternal}
        workspaceLabel="Merapath Programme"
        userName={user?.fullName ?? "Demo Admin"}
        userEmail={user?.email ?? "demo@merapath.example"}
        unreadNotifications={unread}
        workspaces={demoWorkspaces}
      >
        {children}
      </AppShell>
    );
  }

  if (scope === "mentor") {
    const mentor = state.users[3];
    return (
      <AppShell
        navItems={getMentorNavItems()}
        role="mentor"
        workspaceLabel="Assigned schools"
        userName={mentor?.fullName ?? "Dr. Meera Iyer"}
        userEmail={mentor?.email ?? "meera.iyer@merapath.example"}
        unreadNotifications={unread}
        workspaces={demoWorkspaces}
      >
        {children}
      </AppShell>
    );
  }

  const effectiveSchoolId = schoolId ?? state.activeSchoolId;
  const schoolRole: SchoolRole =
    state.activeRole === "principal" ||
    state.activeRole === "coordinator" ||
    state.activeRole === "pillar_lead" ||
    state.activeRole === "teacher"
      ? state.activeRole
      : "coordinator";
  const schoolUser =
    schoolRole === "principal"
      ? state.users[5]
      : schoolRole === "pillar_lead"
        ? state.users[7]
        : schoolRole === "teacher"
          ? state.users[8]
          : state.users[6];

  return (
    <AppShell
      navItems={getSchoolNavItems(effectiveSchoolId, schoolRole)}
      role={schoolRole}
      workspaceLabel={getSchoolName(effectiveSchoolId)}
      userName={schoolUser?.fullName ?? "School Staff"}
      userEmail={schoolUser?.email ?? "staff@school.example"}
      unreadNotifications={unread}
      workspaces={demoWorkspaces}
    >
      {children}
    </AppShell>
  );
}
