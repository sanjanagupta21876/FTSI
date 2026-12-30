"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusLabel } from "@/components/shared/status-label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, Td } from "@/components/ui/table";
import { progressBand } from "@/features/scorecards/pillar-progress";
import { PILLARS, getAuditStage } from "@/lib/constants/pillars";
import { formatDisplayDate, formatDisplayDateTime } from "@/lib/dates";
import { DEMO_TODAY } from "@/lib/demo/clock";
import { addDays } from "@/lib/demo/engine";
import {
  activeMentorId, activityReportDue, behindPillars, currentProgress, currentStageName, evidenceSummary,
  reportDaysLate, schoolAudit, schoolWorkload,
} from "@/lib/demo/selectors";
import type { DemoState } from "@/lib/demo/types";
import { BandLabel, Bar, BarList, Due, Muted, Section, StatRow, score } from "@/components/shared/kit";
import { useDemoSession } from "./shell";

const mean = (values: Array<number | null>) => {
  const known = values.filter((v): v is number => v !== null);
  return known.length ? known.reduce((a, b) => a + b, 0) / known.length : null;
};

export function useProgramme() {
  const demo = useDemoSession();
  const { state } = demo;
  const rows = React.useMemo(
    () =>
      state.schools.map((school) => ({
        school,
        progress: currentProgress(state, school.id),
        workload: schoolWorkload(state, school.id),
        evidence: evidenceSummary(state, school.id),
        behind: behindPillars(state, school.id),
        audit: schoolAudit(state, school.id),
        stage: currentStageName(state, school.id),
        mentor: state.users.find((u) => u.id === activeMentorId(state, school.id)),
      })),
    [state],
  );
  const pillars = PILLARS.map((p) => ({ ...p, value: mean(rows.map((r) => r.progress.pillars[p.number - 1]?.score ?? null)) }));
  return { ...demo, rows, pillars, overall: mean(rows.map((r) => r.progress.overall)), measured: rows.filter((r) => r.progress.overall !== null).length };
}
type Row = ReturnType<typeof useProgramme>["rows"][number];

const sum = (rows: Row[], key: keyof Row["workload"]) => rows.reduce((n, r) => n + r.workload[key], 0);
export const levelTotal = (audit: Row["audit"]) => Object.values(audit?.pillarLevels ?? {}).reduce((n, l) => n + l.level, 0);

function ReleaseQueue({ state }: { state: DemoState }) {
  const signed = state.scorecards.filter((s) => s.status === "signed");
  const proposed = state.mentorAssignments.filter((a) => a.status === "proposed");
  const name = (id: string) => state.schools.find((s) => s.id === id)?.name ?? "";
  if (!signed.length && !proposed.length) return <Muted>No decisions are waiting.</Muted>;
  return (
    <ul className="divide-y divide-border">
      {signed.map((s) => (
        <QueueItem key={s.id} href="/admin/scorecards" title={`Release ${name(s.schoolId)} ${s.period.toUpperCase()} scorecard`} detail="Signed by the Principal and mentor" />
      ))}
      {proposed.map((a) => (
        <QueueItem key={a.id} href="/admin/mentors" title={`Decide mentor for ${name(a.schoolId)}`} detail={`${state.users.find((u) => u.id === a.mentorId)?.fullName ?? ""} proposed`} />
      ))}
    </ul>
  );
}

function QueueItem({ href, title, detail, aside }: { href: string; title: string; detail: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <li className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
      <div className="min-w-0">
        <Link href={href} className="text-sm font-medium text-ink hover:text-primary hover:underline">{title}</Link>
        <p className="text-xs text-ink-muted">{detail}</p>
      </div>
      {aside ?? <ArrowRight className="h-4 w-4 shrink-0 text-ink-subtle" aria-hidden />}
    </li>
  );
}

function SchoolProgressTable({ rows }: { rows: Row[] }) {
  return (
    <Table caption="Progress by school" head={["School", "Status", "Current stage", "Progress to date", "Mentor", { label: "Overdue reports", right: true }]}>
      {rows.map((r) => (
        <tr key={r.school.id}>
          <Td>
            <Link href={`/admin/schools/${r.school.id}`} className="font-medium text-ink hover:text-primary hover:underline">{r.school.name}</Link>
            <p className="text-xs">{r.school.city}, {r.school.state}</p>
          </Td>
          <Td><StatusLabel status={r.school.status} /></Td>
          <Td>{r.stage}</Td>
          <Td className="min-w-40">
            {r.progress.overall === null ? "No approved plan yet" : (
              <div className="flex items-center gap-3"><Bar value={r.progress.overall} label={r.school.name} /><span className="w-10 text-right font-medium tabular-nums text-ink">{score(r.progress.overall)}</span></div>
            )}
          </Td>
          <Td className="whitespace-nowrap">{r.mentor?.fullName ?? "Not assigned"}</Td>
          <Td right className={r.workload.reportsOverdue ? "font-medium text-danger" : ""}>{r.workload.reportsOverdue}</Td>
        </tr>
      ))}
    </Table>
  );
}

const PillarSection = ({ pillars, measured }: { pillars: ReturnType<typeof useProgramme>["pillars"]; measured: number }) => (
  <Section title="Progress by pillar" description={`Average of the ${measured} schools with an approved plan, this session to date.`}>
    <BarList items={pillars.map((p) => ({ label: p.name, value: p.value }))} />
  </Section>
);

/* ------------------------------------------------------------ admin */

function AdminDashboard() {
  const { state, rows, pillars, overall, measured } = useProgramme();
  const activities = state.activities;
  const evidence = rows.filter((r) => r.school.status === "active").map((r) => r.evidence);
  const total = (k: "accepted" | "added" | "returned" | "missing") => evidence.reduce((n, e) => n + e[k], 0);
  const pending = sum(rows, "activitiesToApprove") + sum(rows, "plansToApprove") + state.scorecards.filter((s) => s.status === "signed" || s.status === "ready").length + state.mentorAssignments.filter((a) => a.status === "proposed").length;
  const activityStatus = (["accepted", "report_submitted", "report_due", "approved", "submitted", "draft", "cancelled"] as const).map((s) => ({ s, n: activities.filter((a) => a.status === s).length }));

  return (
    <div className="space-y-6">
      <PageHeader title="Programme dashboard" description="All registered schools in the 2026–27 session." actions={<Button asChild size="sm"><Link href="/admin/schools">Manage schools</Link></Button>} />
      <StatRow
        items={[
          { label: "Registered schools", value: rows.length, detail: `${rows.reduce((n, r) => n + r.school.studentCount, 0).toLocaleString("en-IN")} students (count only)`, href: "/admin/schools" },
          { label: "Active", value: rows.filter((r) => r.school.status === "active").length, detail: "Delivering the programme" },
          { label: "Onboarding", value: rows.filter((r) => r.school.status === "onboarding").length, detail: "Setup not complete" },
          { label: "Assigned mentors", value: new Set(rows.flatMap((r) => (r.mentor ? [r.mentor.id] : []))).size, detail: `Covering ${rows.filter((r) => r.mentor).length} schools`, href: "/admin/mentors" },
          { label: "Programme progress", value: score(overall), detail: `${measured} schools measured` },
          { label: "Pending approvals", value: pending, detail: "Schools and Merapath" },
        ]}
      />
      <Section title="Progress by school" flush><SchoolProgressTable rows={rows} /></Section>
      <div className="grid gap-6 lg:grid-cols-2">
        <PillarSection pillars={pillars} measured={measured} />
        <Section title="Activities and evidence" description="Every record across all schools.">
          <div className="grid gap-6 sm:grid-cols-2">
            <div>
              <h3 className="mb-2 text-sm font-medium text-ink">{activities.length} activities</h3>
              <ul className="space-y-2">{activityStatus.filter((x) => x.n).map(({ s, n }) => <li key={s} className="flex items-center justify-between text-sm"><StatusLabel status={s} /><span className="tabular-nums text-ink">{n}</span></li>)}</ul>
            </div>
            <div>
              <h3 className="mb-2 text-sm font-medium text-ink">Evidence checklist, active schools</h3>
              <ul className="space-y-2">
                {(["accepted", "added", "returned", "missing"] as const).map((k) => <li key={k} className="flex items-center justify-between text-sm"><StatusLabel status={k} /><span className="tabular-nums text-ink">{total(k)}</span></li>)}
              </ul>
            </div>
          </div>
        </Section>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Waiting for a Director decision"><ReleaseQueue state={state} /></Section>
        <Section title="Recent activity" action={<Link href="/admin/audit-log" className="text-xs font-medium text-primary hover:underline">Open audit log</Link>}>
          <ul className="space-y-3">
            {state.auditLog.slice(0, 6).map((l) => (
              <li key={l.id} className="text-sm">
                <p className="text-ink">{l.summary}</p>
                <p className="text-xs text-ink-muted">{l.actorName}, {state.schools.find((s) => s.id === l.schoolId)?.name ?? "Platform"}, {formatDisplayDateTime(l.at)}</p>
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </div>
  );
}

/* --------------------------------------------------------- director */

function DirectorDashboard() {
  const { state, rows, pillars, overall, measured } = useProgramme();
  const readiness = (["Foundation", "Growing", "Strong"] as const).map((stage) => ({
    stage,
    schools: rows.filter((r) => r.audit?.status === "locked" && getAuditStage(levelTotal(r.audit)) === stage).map((r) => r.school.name),
  }));
  const noBaseline = rows.filter((r) => r.audit?.status !== "locked").length;
  const gaps = rows
    .flatMap((r) => r.progress.pillars.filter((p) => p.score !== null && progressBand(p.score) === "needs_support").map((p) => ({ ...p, school: r.school })))
    .sort((a, b) => (a.score ?? 0) - (b.score ?? 0));
  const attention = rows
    .map((r) => ({
      ...r,
      reasons: [
        r.workload.reportsOverdue && `${r.workload.reportsOverdue} overdue ${r.workload.reportsOverdue === 1 ? "report" : "reports"}`,
        r.behind.length && `${r.behind.length} ${r.behind.length === 1 ? "pillar" : "pillars"} behind plan`,
        r.workload.overdueActions && `${r.workload.overdueActions} overdue ${r.workload.overdueActions === 1 ? "action" : "actions"}`,
        r.school.status === "onboarding" && "Setup not complete",
        r.school.status === "active" && r.audit?.status !== "locked" && "Baseline not locked",
      ].filter((x): x is string => !!x),
    }))
    .filter((r) => r.reasons.length)
    .sort((a, b) => b.workload.reportsOverdue + b.behind.length - (a.workload.reportsOverdue + a.behind.length));
  const mentors = state.users.filter((u) => u.internalRoles.includes("mentor")).map((m) => {
    const own = rows.filter((r) => r.mentor?.id === m.id);
    const reviewed = state.activities.filter((a) => a.report?.reviewedByName === m.fullName).length;
    const last = state.checkIns.filter((c) => c.mentorId === m.id).map((c) => c.heldOn).sort().at(-1);
    return { m, own, reviewed, waiting: sum(own, "reportsToReview") + sum(own, "evidenceToReview"), visits: state.visits.filter((v) => v.mentorId === m.id && v.month === `${DEMO_TODAY.slice(0, 7)}-01` && v.status !== "planned").length, last, progress: mean(own.map((r) => r.progress.overall)) };
  });
  const participating = rows.filter((r) => r.workload.reportsToReview + state.activities.filter((a) => a.schoolId === r.school.id && a.status === "accepted").length > 0).length;

  return (
    <div className="space-y-6">
      <PageHeader title="Programme performance" description="Session 2026–27 to date, calculated from accepted records." actions={<Button asChild size="sm"><Link href="/admin/scorecards">Scorecard release</Link></Button>} />
      <StatRow
        items={[
          { label: "Overall progress", value: score(overall), detail: `Average of ${measured} schools` },
          { label: "Schools delivering", value: `${participating} of ${rows.length}`, detail: "At least one reported activity" },
          { label: "Pillars below 50%", value: gaps.length, detail: "Across all schools", tone: gaps.length ? "danger" : undefined },
          { label: "Waiting for you", value: state.scorecards.filter((s) => s.status === "signed").length + state.mentorAssignments.filter((a) => a.status === "proposed").length, detail: "Releases and mentor proposals", href: "/admin/scorecards" },
        ]}
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Waiting for your decision"><ReleaseQueue state={state} /></Section>
        <Section title="Schools requiring attention">
          {attention.length ? (
            <ul className="divide-y divide-border">
              {attention.map((r) => <QueueItem key={r.school.id} href={r.school.status === "active" ? `/school/${r.school.id}` : `/admin/schools/${r.school.id}`} title={r.school.name} detail={r.reasons.join(", ")} aside={r.progress.overall !== null ? <BandLabel band={progressBand(r.progress.overall)} /> : undefined} />)}
            </ul>
          ) : <Muted>No school currently needs attention.</Muted>}
        </Section>
      </div>
      <Section title="Pillar progress by school" description="Below 50% needs support. 50–74% is progressing. 75% and above is on track." flush>
        <Table caption="Pillar progress by school" head={["School", ...PILLARS.map((p) => ({ label: p.shortName, right: true })), { label: "Overall", right: true }]}>
          {rows.filter((r) => r.progress.overall !== null).map((r) => (
            <tr key={r.school.id}>
              <Td><Link href={`/school/${r.school.id}`} className="font-medium text-ink hover:text-primary hover:underline">{r.school.name}</Link></Td>
              {r.progress.pillars.map((p) => <Td key={p.pillarNumber} right className={p.band === "needs_support" ? "bg-danger-soft font-medium text-danger" : p.band === "progressing" ? "bg-attention-soft text-attention" : "text-ink"}>{score(p.score)}</Td>)}
              <Td right className="font-semibold text-ink">{score(r.progress.overall)}</Td>
            </tr>
          ))}
        </Table>
      </Section>
      <div className="grid gap-6 lg:grid-cols-2">
        <PillarSection pillars={pillars} measured={measured} />
        <Section title="Readiness distribution" description="Baseline level total out of 24, from locked audits.">
          <ul className="space-y-4">
            {readiness.map((r) => (
              <li key={r.stage} className="flex items-start justify-between gap-4 border-b border-border pb-3 last:border-0">
                <div><p className="text-sm font-medium text-ink">{r.stage}</p><p className="text-xs text-ink-muted">{r.schools.join(", ") || "No schools"}</p></div>
                <span className="text-lg font-semibold tabular-nums text-ink">{r.schools.length}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-ink-muted">{noBaseline} {noBaseline === 1 ? "school has" : "schools have"} no locked baseline yet.</p>
        </Section>
      </div>
      <Section title="Largest programme gaps" flush>
        <Table caption="Largest programme gaps" empty="No pillar is below 50%." head={["School", "Pillar", { label: "Progress", right: true }, { label: "Accepted activities", right: true }, { label: "Accepted evidence", right: true }]}>
          {gaps.slice(0, 6).map((g) => (
            <tr key={`${g.school.id}-${g.pillarNumber}`}>
              <Td className="font-medium text-ink">{g.school.name}</Td>
              <Td><Link className="text-primary hover:underline" href={`/school/${g.school.id}/pillars/${g.pillarNumber}`}>{PILLARS[g.pillarNumber - 1]?.name}</Link></Td>
              <Td right className="font-medium text-ink">{score(g.score)}</Td>
              <Td right>{g.acceptedActivities} of {g.plannedActivities}</Td>
              <Td right>{g.acceptedEvidence} of {g.expectedEvidence}</Td>
            </tr>
          ))}
        </Table>
      </Section>
      <Section title="Mentor performance" flush>
        <Table caption="Mentor performance" head={["Mentor", { label: "Schools", right: true }, { label: "Reports reviewed", right: true }, { label: "Waiting for review", right: true }, { label: "Visits held this month", right: true }, "Last check-in", { label: "Average school progress", right: true }]}>
          {mentors.map((x) => (
            <tr key={x.m.id}><Td className="font-medium text-ink">{x.m.fullName}</Td><Td right>{x.own.length}</Td><Td right>{x.reviewed}</Td><Td right>{x.waiting}</Td><Td right>{x.visits}</Td><Td>{formatDisplayDate(x.last)}</Td><Td right>{score(x.progress)}</Td></tr>
          ))}
        </Table>
      </Section>
    </div>
  );
}

/* ------------------------------------------------------- operations */

function OperationsDashboard() {
  const { state, rows } = useProgramme();
  const name = (id: string | null) => state.schools.find((s) => s.id === id)?.name ?? "Merapath";
  const setup = rows.filter((r) => r.school.status === "onboarding").flatMap((r) => r.school.onboardingItems.filter((i) => i.status !== "completed").map((i) => ({ ...i, school: r.school })));
  const overdue = state.activities.map((a) => ({ a, due: activityReportDue(state, a) })).map((x) => ({ ...x, late: reportDaysLate(state, x.a, x.due) })).filter((x) => x.late > 0).sort((x, y) => y.late - x.late);
  const approvals = state.activities.filter((a) => a.status === "submitted").sort((a, b) => a.plannedOn.localeCompare(b.plannedOn));
  const plans = state.annualPlans.filter((p) => p.status === "submitted");
  const evidence = state.evidenceItems.filter((e) => e.status === "returned" || e.status === "added");
  const visits = state.visits.filter((v) => v.status === "planned" && v.plannedOn <= addDays(DEMO_TODAY, 30));
  const unassigned = rows.filter((r) => !r.mentor);
  const invites = state.invitations.filter((i) => i.status === "pending");
  return (
    <div className="space-y-6">
      <PageHeader title="Operations dashboard" description="Setup, assignments and overdue follow-up across all schools." actions={<Button asChild size="sm"><Link href="/admin/schools">Register or set up a school</Link></Button>} />
      <StatRow
        items={[
          { label: "Setup items open", value: setup.length, detail: `${rows.filter((r) => r.school.status === "onboarding").length} schools onboarding` },
          { label: "Schools without a mentor", value: unassigned.length, href: "/admin/mentors", tone: unassigned.length ? "attention" : undefined },
          { label: "Invitations pending", value: invites.length, href: "/admin/users" },
          { label: "Waiting for a Principal", value: approvals.length + plans.length, detail: "Activities and plans" },
          { label: "Overdue reports", value: overdue.length, tone: overdue.length ? "danger" : undefined },
          { label: "Evidence follow-ups", value: evidence.length, detail: "Returned or in review" },
        ]}
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Onboarding tasks">
          {setup.length ? <ul className="divide-y divide-border">{setup.map((i) => <QueueItem key={i.id} href={`/admin/schools/${i.school.id}`} title={i.label} detail={i.school.name} aside={<Badge variant={i.isMandatory ? "attention" : "neutral"}>{i.isMandatory ? "Mandatory" : "Optional"}</Badge>} />)}</ul> : <Muted>All registered schools have completed setup.</Muted>}
        </Section>
        <Section title="School assignments" flush>
          <Table caption="School assignments" head={["School", "Mentor", "Status"]}>
            {rows.map((r) => {
              const proposal = state.mentorAssignments.find((a) => a.schoolId === r.school.id && a.status === "proposed");
              return <tr key={r.school.id}><Td className="font-medium text-ink">{r.school.name}</Td><Td>{r.mentor?.fullName ?? state.users.find((u) => u.id === proposal?.mentorId)?.fullName ?? "None"}</Td><Td><Badge variant={r.mentor ? "success" : "attention"}>{r.mentor ? "Assigned" : proposal ? "Awaiting Director" : "Needs proposal"}</Badge></Td></tr>;
            })}
          </Table>
        </Section>
      </div>
      <Section title="Overdue activity reports" flush>
        <Table caption="Overdue activity reports" empty="No reports are overdue." head={["Activity", "School", "Owner", "Due", { label: "Working days late", right: true }]}>
          {overdue.map(({ a, due, late }) => (
            <tr key={a.id}><Td><Link href={`/school/${a.schoolId}/activities/${a.id}`} className="font-medium text-ink hover:text-primary hover:underline">{a.title}</Link></Td><Td>{name(a.schoolId)}</Td><Td>{state.users.find((u) => u.id === a.teacherId)?.fullName}</Td><Td>{formatDisplayDate(due)}</Td><Td right className="font-medium text-danger">{late}</Td></tr>
          ))}
        </Table>
      </Section>
      <div className="grid gap-6 lg:grid-cols-3">
        <Section title="Waiting for a Principal">
          <ul className="divide-y divide-border">
            {plans.map((p) => <QueueItem key={p.id} href={`/school/${p.schoolId}/plan`} title={`Annual plan version ${p.version}`} detail={name(p.schoolId)} />)}
            {approvals.map((a) => <QueueItem key={a.id} href={`/school/${a.schoolId}/activities/${a.id}`} title={a.title} detail={`${name(a.schoolId)}, planned ${formatDisplayDate(a.plannedOn)}`} />)}
          </ul>
          {!plans.length && !approvals.length && <Muted>Nothing is waiting.</Muted>}
        </Section>
        <Section title="Evidence follow-ups">
          {evidence.length ? <ul className="divide-y divide-border">{evidence.map((e) => <QueueItem key={e.id} href={`/school/${e.schoolId}/evidence`} title={e.title} detail={name(e.schoolId)} aside={<StatusLabel status={e.status} />} />)}</ul> : <Muted>No evidence needs follow-up.</Muted>}
        </Section>
        <Section title="Upcoming mentor visits">
          {visits.length ? <ul className="divide-y divide-border">{visits.map((v) => <QueueItem key={v.id} href={`/school/${v.schoolId}/actions`} title={name(v.schoolId)} detail={state.users.find((u) => u.id === v.mentorId)?.fullName ?? ""} aside={<Due on={v.plannedOn} overdue={v.plannedOn < DEMO_TODAY} />} />)}</ul> : <Muted>No visits are planned in the next 30 days.</Muted>}
        </Section>
      </div>
    </div>
  );
}

export function AdminHome() {
  const { session } = useDemoSession();
  if (session.role === "programme") return <DirectorDashboard />;
  if (session.role === "ops") return <OperationsDashboard />;
  return <AdminDashboard />;
}
