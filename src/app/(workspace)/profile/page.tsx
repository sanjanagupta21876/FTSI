import { DemoShell } from "@/components/demo/shell";
import { DemoProfile } from "@/components/demo/account";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/shared/page-header";
import { ConfigBanner } from "@/components/shared/banners";
import { ProfileForm } from "@/features/auth/components/profile-form";
import { isDemoMode, isSupabaseConfigured } from "@/lib/env";
import { requireSession } from "@/lib/auth/guards";

export default async function ProfilePage() {
  if (isDemoMode()) return <DemoShell><DemoProfile /></DemoShell>;
  const configured = isSupabaseConfigured();
  const session = configured ? await requireSession() : null;

  return (
    <div className="min-h-screen bg-surface-subtle">
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        {!configured && <ConfigBanner />}
        <PageHeader
          title="Profile & security"
          description="Manage your contact details, daily email digest preference and two-step verification status."
          breadcrumbs={[
            { label: "Workspaces", href: "/workspaces" },
            { label: "Profile" },
          ]}
        />

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Personal details</CardTitle>
              <CardDescription>Displayed to colleagues within your assigned schools and programme team.</CardDescription>
            </CardHeader>
            <CardContent>
              {session ? (
                <ProfileForm
                  email={session.email}
                  initialFullName={session.fullName}
                  initialPhone={session.phone ?? ""}
                  initialDigestEnabled={session.digestEnabled}
                />
              ) : (
                <p className="text-sm text-ink-muted">
                  Sign in once Supabase is connected to update your profile.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Two-step verification (MFA)</CardTitle>
              <CardDescription>
                Required for Admin, Programme Director, Operations and FTSI Mentor roles; optional for school staff.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <span className="text-sm text-ink">Current session status:</span>
                {session?.aal === "aal2" ? (
                  <Badge variant="success">Verified (AAL2)</Badge>
                ) : (
                  <Badge variant="attention">Standard (AAL1)</Badge>
                )}
              </div>
              <Button asChild variant="secondary" size="sm">
                <Link href="/mfa">Manage authenticator</Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
