"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AppShell } from "@/components/shared/app-shell";
import { NoPermissionState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { adminSectionFromPath, canOpenAdminSection, canOpenSchoolPage } from "@/lib/auth/permissions";
import { ROLE_META } from "@/lib/constants/roles";
import { canAccessSchool, homePath, pendingApprovals, pendingReviews } from "@/lib/demo/selectors";
import { useDemo } from "@/lib/demo/store";
import { clearAllDrafts } from "@/lib/form-draft";
import type { DemoSession, DemoState } from "@/lib/demo/types";
import { backToSchools, getInternalNavItems, getMentorNavItems, getSchoolNavItems } from "@/lib/navigation";
import { NoticeHost, PageSkeleton } from "@/components/shared/kit";

/** Same decision for every demo route, including addresses typed by hand. */
export function demoRouteAccess(state: DemoState, session: DemoSession, pathname: string): boolean {
  const [area, id, page = ""] = pathname.split("/").filter(Boolean);
  switch (area) {
    case "admin":
      return session.role !== "mentor" && canOpenAdminSection([session.role], adminSectionFromPath(pathname));
    case "mentor":
      return session.role === "mentor" && (id !== "schools" || canAccessSchool(state, session, page));
    case "school":
      return !!id && canAccessSchool(state, session, id) && canOpenSchoolPage(session.role, page);
    default:
      return true;
  }
}

function navFor(state: DemoState, session: DemoSession, pathname: string) {
  const [area, id] = pathname.split("/").filter(Boolean);
  const schoolId = area === "school" && id ? id : session.schoolId;
  if (schoolId) return getSchoolNavItems(schoolId, session.role, session.role === "principal" ? { approvals: pendingApprovals(state, schoolId) } : {});
  if (session.role === "mentor") return getMentorNavItems({ reviews: pendingReviews(state, session) });
  return getInternalNavItems(session.role === "admin" || session.role === "programme" || session.role === "ops" ? [session.role] : []);
}

export function DemoShell({ children }: { children: React.ReactNode }) {
  const { state, isReady, session, user, signOut } = useDemo();
  const pathname = usePathname();
  const router = useRouter();

  if (!isReady)
    return (
      <div className="mx-auto max-w-[1360px] p-6">
        <PageSkeleton />
      </div>
    );

  if (!session || !user)
    return (
      <div className="mx-auto max-w-lg p-6 pt-16 text-center">
        <h1 className="text-xl font-semibold text-ink">Choose a demo account</h1>
        <p className="mt-2 text-sm text-ink-muted">This page opens once you are signed in to a demo account.</p>
        <Button asChild className="mt-5">
          <Link href={`/sign-in?next=${encodeURIComponent(pathname)}`}>Go to demo sign-in</Link>
        </Button>
      </div>
    );

  const allowed = demoRouteAccess(state, session, pathname);
  const [area, id] = pathname.split("/").filter(Boolean);
  const schoolId = allowed && area === "school" ? id : session.schoolId;
  const school = state.schools.find((s) => s.id === schoolId);

  return (
    <AppShell
      navItems={navFor(state, session, allowed ? pathname : "")}
      backHref={allowed && area === "school" ? backToSchools(session.role) : undefined}
      role={session.role}
      workspaceLabel={school?.name ?? (session.role === "mentor" ? "Assigned schools" : "FTSI programme")}
      userName={user.fullName}
      userEmail={user.email}
      unreadNotifications={state.notifications.filter((n) => n.userId === user.id && !n.readAt).length}
      homeHref={homePath(session)}
      onSignOut={() => {
        clearAllDrafts();
        signOut();
        router.push("/sign-in");
      }}
    >
      {allowed ? (
        children
      ) : (
        <NoPermissionState
          backHref={homePath(session)}
          backLabel="Go to your home page"
          message={`${ROLE_META[session.role].label} accounts cannot open this page, or this school is outside your access.`}
        />
      )}
      <NoticeHost note="Demo data, saved in this browser only." />
    </AppShell>
  );
}

/** Narrow a page to a signed-in persona. DemoShell has already refused everyone else. */
export function useDemoSession() {
  const demo = useDemo();
  if (!demo.session || !demo.user) throw new Error("Demo pages must be rendered inside DemoShell.");
  return { ...demo, session: demo.session, user: demo.user };
}
