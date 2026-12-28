import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Building2, ShieldCheck, UserCheck } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfigBanner } from "@/components/shared/banners";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/states";
import { isDemoMode, isSupabaseConfigured } from "@/lib/env";
import { requireSession } from "@/lib/auth/guards";
import { ROLE_META, isInternalRole } from "@/lib/constants/roles";
import { MESSAGES } from "@/lib/messages";
import { signOutAction } from "@/features/auth/actions";

export default async function WorkspacesPage() {
  if (isDemoMode()) redirect("/sign-in");
  const configured = isSupabaseConfigured();
  const session = configured ? await requireSession() : null;

  return (
    <div className="min-h-screen bg-surface-subtle">
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <div className="mb-8 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary text-white font-semibold text-xs">
              FT
            </div>
            <div>
              <p className="text-sm font-semibold text-ink">{MESSAGES.brand.name}</p>
              <p className="text-xs text-ink-muted">{MESSAGES.brand.organisation}</p>
            </div>
          </div>
          {session && (
            <form action={signOutAction}>
              <Button variant="secondary" size="sm" type="submit">
                {MESSAGES.actions.signOut}
              </Button>
            </form>
          )}
        </div>

        {!configured && <ConfigBanner />}

        <PageHeader
          title="Choose workspace"
          description="You work in one role and school context at a time. Select a workspace to continue."
        />

        {session ? (
          session.workspaces.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {session.workspaces.map((ws) => {
                const meta = ROLE_META[ws.role];
                const internal = isInternalRole(ws.role);
                const needsMfa = meta.requiresMfa && session.aal !== "aal2";
                return (
                  <Link key={ws.id} href={needsMfa ? "/mfa" : ws.href} className="group block">
                    <Card className="h-full transition-colors group-hover:border-primary/50">
                      <CardContent className="p-5 flex flex-col h-full justify-between gap-4">
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between">
                            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary-soft text-primary">
                              {ws.role === "mentor" ? (
                                <UserCheck className="h-4 w-4" />
                              ) : internal ? (
                                <ShieldCheck className="h-4 w-4" />
                              ) : (
                                <Building2 className="h-4 w-4" />
                              )}
                            </div>
                            {needsMfa ? (
                              <Badge variant="attention">MFA required</Badge>
                            ) : (
                              <Badge variant={internal ? "primary" : "neutral"}>
                                {meta.shortLabel}
                              </Badge>
                            )}
                          </div>
                          <div>
                            <h2 className="text-base font-semibold text-ink">
                              {ws.schoolName ?? meta.label}
                            </h2>
                            <p className="mt-0.5 text-xs text-ink-muted">{meta.scope}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 text-xs font-medium text-primary">
                          <span>{needsMfa ? "Complete two-step sign-in" : "Open workspace"}</span>
                          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                );
              })}
            </div>
          ) : (
            <EmptyState
              icon={<Building2 className="h-5 w-5" />}
              title="No active workspaces assigned"
              description="Your account is signed in, but no active role or school membership is currently assigned. Contact Merapath Programme Operations."
            />
          )
        ) : (
          <EmptyState
            icon={<ShieldCheck className="h-5 w-5" />}
            title="Connect Supabase to view assigned workspaces"
            description="Once your Supabase project URL, anon key and initial migrations are applied, your active internal roles and school memberships will appear here automatically."
            action={
              <Button asChild variant="secondary">
                <Link href="/sign-in">Back to sign in</Link>
              </Button>
            }
          />
        )}
      </div>
    </div>
  );
}
