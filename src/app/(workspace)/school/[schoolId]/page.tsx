import { SchoolHome } from "@/components/workspace/home/school-home";
import Link from "next/link";
import { Activity, CheckSquare, FileSpreadsheet, ListChecks, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/page-header";
import { StatusLabel } from "@/components/shared/status-label";
import { IMPLEMENTATION_STAGES, PILLARS } from "@/lib/constants/pillars";
import { createServerSupabaseClient } from "@/lib/database/server";
import { getSessionContext } from "@/lib/auth/session";
import { isDemoMode, isSupabaseConfigured } from "@/lib/env";

/**
 * C01 School home (Blueprint Section 8.1):
 * Adapts primary card & actions based on the active school role
 * (Principal, Coordinator, Pillar Lead, Teacher).
 */
export default async function SchoolHomePage({
  params,
}: {
  params: Promise<{ schoolId: string }>;
}) {
  const { schoolId } = await params;
  if (isDemoMode()) return <SchoolHome schoolId={schoolId} />;
  const configured = isSupabaseConfigured();
  const session = configured ? await getSessionContext() : null;
  const memberRole =
    session?.schoolMemberships.find((m) => m.schoolId === schoolId)?.role ?? "coordinator";

  let school: { name: string; status: string; city: string; state: string } | null = null;
  let pendingApprovals = 0;
  let dueReports = 0;
  let openActions = 0;

  if (configured && session) {
    const supabase = await createServerSupabaseClient();
    const [schoolRes, approvalsRes, dueRes, actionsRes] = await Promise.all([
      supabase!.from("schools").select("name, status, city, state").eq("id", schoolId).maybeSingle(),
      supabase!.from("activities").select("id", { count: "exact", head: true }).eq("school_id", schoolId).eq("status", "submitted"),
      supabase!.from("activities").select("id", { count: "exact", head: true }).eq("school_id", schoolId).eq("status", "report_due"),
      supabase!.from("actions").select("id", { count: "exact", head: true }).eq("school_id", schoolId).eq("status", "open"),
    ]);
    school = schoolRes.data;
    pendingApprovals = approvalsRes.count ?? 0;
    dueReports = dueRes.count ?? 0;
    openActions = actionsRes.count ?? 0;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={school?.name ?? "School workspace"}
        description={
          school
            ? `${school.city}, ${school.state} — FTSI six-pillar implementation workspace.`
            : "School implementation home adapted for your assigned role."
        }
        actions={school ? <StatusLabel status={school.status} /> : undefined}
      />

      {/* Role-specific primary action card */}
      {memberRole === "principal" && (
        <Card className="border-primary/25 bg-primary-soft/40">
          <CardContent className="p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <CheckSquare className="mt-0.5 h-5 w-5 text-primary shrink-0" />
              <div>
                <h2 className="text-base font-semibold text-ink">
                  {pendingApprovals} approval decision(s) waiting
                </h2>
                <p className="text-sm text-ink-muted">
                  Review submitted activities, year plans and scorecard sign-offs in one decision list.
                </p>
              </div>
            </div>
            <Button asChild size="sm">
              <Link href={`/school/${schoolId}/approvals`}>Open approvals</Link>
            </Button>
          </CardContent>
        </Card>
      )}

      {memberRole === "teacher" && (
        <Card className="border-primary/25 bg-primary-soft/40">
          <CardContent className="p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <Activity className="mt-0.5 h-5 w-5 text-primary shrink-0" />
              <div>
                <h2 className="text-base font-semibold text-ink">
                  {dueReports} activity report(s) due
                </h2>
                <p className="text-sm text-ink-muted">
                  File routine activity reports within three working days using the mobile-first form.
                </p>
              </div>
            </div>
            <Button asChild size="sm">
              <Link href={`/school/${schoolId}/calendar`}>Open activities</Link>
            </Button>
          </CardContent>
        </Card>
      )}

      {(memberRole === "coordinator" || memberRole === "pillar_lead") && (
        <div className="grid gap-4 sm:grid-cols-3">
          <Card>
            <CardContent className="p-5">
              <p className="text-xs font-medium text-ink-muted">Pending approvals</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{pendingApprovals}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <p className="text-xs font-medium text-ink-muted">Reports due</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{dueReports}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <p className="text-xs font-medium text-ink-muted">Open actions</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{openActions}</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Eight-stage implementation journey strip */}
      <Card>
        <CardHeader>
          <CardTitle>Eight-stage implementation journey</CardTitle>
          <CardDescription>End-to-end path from registration to signed quarterly scorecards.</CardDescription>
        </CardHeader>
        <CardContent>
          <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {IMPLEMENTATION_STAGES.map((stage, idx) => (
              <li
                key={stage.key}
                className="flex items-center gap-2.5 rounded-md border border-border bg-surface-subtle/50 px-3 py-2 text-xs font-medium text-ink"
              >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface border border-border text-xs font-semibold text-ink-muted">
                  {idx + 1}
                </span>
                <span className="truncate">{stage.name}</span>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>

      {/* Six connected pillars overview */}
      <Card>
        <CardHeader>
          <CardTitle>Six FTSI pillars</CardTitle>
          <CardDescription>All activities, evidence and targets connect across these six pillars.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {PILLARS.map((p) => (
              <div
                key={p.number}
                className="rounded-md border border-border p-3.5 bg-surface flex items-start gap-3"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary text-xs font-semibold">
                  P{p.number}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink leading-snug">{p.name}</p>
                  <p className="mt-0.5 text-xs text-ink-muted">{p.shortName}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button asChild variant="secondary" size="sm">
              <Link href={`/school/${schoolId}/audit`}>
                <ShieldCheck className="h-4 w-4" />
                Readiness audit
              </Link>
            </Button>
            <Button asChild variant="secondary" size="sm">
              <Link href={`/school/${schoolId}/plan`}>
                <FileSpreadsheet className="h-4 w-4" />
                Year plan
              </Link>
            </Button>
            <Button asChild variant="secondary" size="sm">
              <Link href={`/school/${schoolId}/evidence`}>
                <ListChecks className="h-4 w-4" />
                Evidence checklist
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
