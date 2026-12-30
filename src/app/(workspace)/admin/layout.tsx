import { AppShell } from "@/components/shared/app-shell";
import { ConfigBanner } from "@/components/shared/banners";
import { NoticeHost } from "@/components/shared/kit";
import { NoPermissionState } from "@/components/shared/states";
import { DemoShell } from "@/components/demo/shell";
import { requireInternalRole } from "@/lib/auth/guards";
import { isDemoMode, isSupabaseConfigured } from "@/lib/env";
import { getInternalNavItems } from "@/lib/navigation";
import { redirect } from "next/navigation";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (isDemoMode()) {
    return <DemoShell>{children}</DemoShell>;
  }

  const configured = isSupabaseConfigured();

  if (!configured) {
    return (
      <AppShell
        navItems={getInternalNavItems(["admin", "programme", "ops"])}
        role="admin"
        workspaceLabel="Merapath Programme"
        userName="Setup mode"
        userEmail="Supabase not linked"
      >
        <ConfigBanner />
        {children}
      </AppShell>
    );
  }

  const { session, permitted, mfaRequired } = await requireInternalRole([
    "admin",
    "programme",
    "ops",
  ]);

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

  const primaryRole =
    session.internalRoles.find((r) => r === "admin" || r === "programme" || r === "ops") ?? "ops";

  return (
    <AppShell
      navItems={getInternalNavItems(session.internalRoles)}
      role={primaryRole}
      workspaceLabel="Merapath Programme"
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
