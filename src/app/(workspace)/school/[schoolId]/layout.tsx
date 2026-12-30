import { AppShell } from "@/components/shared/app-shell";
import { ConfigBanner } from "@/components/shared/banners";
import { NoticeHost } from "@/components/shared/kit";
import { NoPermissionState } from "@/components/shared/states";
import { DemoShell } from "@/components/demo/shell";
import { requireSchoolAccess } from "@/lib/auth/guards";
import { createServerSupabaseClient } from "@/lib/database/server";
import { isDemoMode, isSupabaseConfigured } from "@/lib/env";
import { backToSchools, getSchoolNavItems } from "@/lib/navigation";
import type { AppRole } from "@/lib/constants/roles";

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
      <DemoShell>
        {children}
      </DemoShell>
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

  // Access was checked above, so this only decides which menu to show. Teacher sees the least.
  const role: AppRole =
    session.schoolMemberships.find((m) => m.schoolId === schoolId)?.role ?? session.internalRoles[0] ?? "teacher";

  return (
    <AppShell
      navItems={getSchoolNavItems(schoolId, role)}
      role={role}
      backHref={backToSchools(role)}
      workspaceLabel={school?.name ?? "School workspace"}
      userName={session.fullName}
      userEmail={session.email}
      unreadNotifications={session.unreadNotifications}
      workspaces={session.workspaces}
    >
      {children}
      <NoticeHost />
    </AppShell>
  );
}
