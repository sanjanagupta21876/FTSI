import { redirect } from "next/navigation";
import { AppShell } from "@/components/shared/app-shell";
import { ConfigBanner } from "@/components/shared/banners";
import { NoPermissionState } from "@/components/shared/states";
import { DemoAppShell } from "@/components/demo/demo-app-shell";
import { requireInternalRole } from "@/lib/auth/guards";
import { isDemoMode, isSupabaseConfigured } from "@/lib/env";
import { getMentorNavItems } from "@/lib/navigation";

export default async function MentorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (isDemoMode()) {
    return <DemoAppShell scope="mentor">{children}</DemoAppShell>;
  }

  const configured = isSupabaseConfigured();

  if (!configured) {
    return (
      <AppShell
        navItems={getMentorNavItems()}
        role="mentor"
        workspaceLabel="Mentor workspace"
        userName="Setup mode"
        userEmail="Supabase not linked"
      >
        <ConfigBanner />
        {children}
      </AppShell>
    );
  }

  const { session, permitted, mfaRequired } = await requireInternalRole(["mentor"]);
  if (mfaRequired) redirect("/mfa");

  if (!session || !permitted) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-surface-subtle">
        <div className="max-w-lg w-full">
          <NoPermissionState />
        </div>
      </div>
    );
  }

  return (
    <AppShell
      navItems={getMentorNavItems()}
      role="mentor"
      workspaceLabel="Assigned schools"
      userName={session.fullName}
      userEmail={session.email}
      unreadNotifications={session.unreadNotifications}
      workspaces={session.workspaces}
    >
      {children}
    </AppShell>
  );
}
