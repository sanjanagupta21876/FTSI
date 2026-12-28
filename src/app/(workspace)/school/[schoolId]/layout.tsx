import { AppShell } from "@/components/shared/app-shell";
import { ConfigBanner } from "@/components/shared/banners";
import { NoPermissionState } from "@/components/shared/states";
import { DemoAppShell } from "@/components/demo/demo-app-shell";
import { requireSchoolAccess } from "@/lib/auth/guards";
import { createServerSupabaseClient } from "@/lib/database/server";
import { isDemoMode, isSupabaseConfigured } from "@/lib/env";
import { getSchoolNavItems } from "@/lib/navigation";
import type { SchoolRole } from "@/lib/constants/roles";

export default async function SchoolLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ schoolId: string }>;
}) {
  const { schoolId } = await params;

  if (isDemoMode()) {
    return (
      <DemoAppShell scope="school" schoolId={schoolId}>
        {children}
      </DemoAppShell>
    );
  }

  const configured = isSupabaseConfigured();

  if (!configured) {
    return (
      <AppShell
        navItems={getSchoolNavItems(schoolId, "coordinator")}
        role="coordinator"
        workspaceLabel="School workspace"
        userName="Setup mode"
        userEmail="Supabase not linked"
      >
        <ConfigBanner />
        {children}
      </AppShell>
    );
  }

  const { session, permitted } = await requireSchoolAccess(schoolId);
  if (!session || !permitted) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-surface-subtle">
        <div className="max-w-lg w-full">
          <NoPermissionState />
        </div>
      </div>
    );
  }

  const supabase = await createServerSupabaseClient();
  const { data: school } = await supabase!
    .from("schools")
    .select("name")
    .eq("id", schoolId)
    .maybeSingle();

  const memberRole: SchoolRole =
    session.schoolMemberships.find((m) => m.schoolId === schoolId)?.role ?? "coordinator";

  return (
    <AppShell
      navItems={getSchoolNavItems(schoolId, memberRole)}
      role={memberRole}
      workspaceLabel={school?.name ?? "School workspace"}
      userName={session.fullName}
      userEmail={session.email}
      unreadNotifications={session.unreadNotifications}
      workspaces={session.workspaces}
    >
      {children}
    </AppShell>
  );
}
