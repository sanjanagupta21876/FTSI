"use client";

import { useToday } from "@/components/workspace/context";
import * as React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Bar, BarList, Due, Muted, Section, StatRow, score } from "@/components/shared/kit";
import { PageHeader } from "@/components/shared/page-header";
import { StatusLabel } from "@/components/shared/status-label";
import { TaskList } from "@/components/shared/task-list";
import { Table, Td } from "@/components/ui/table";
import { Tabs, type TabItem } from "@/components/ui/tabs";
import { progressBand } from "@/features/scorecards/pillar-progress";
import { PILLARS, getAuditStage } from "@/lib/constants/pillars";
import { addPlainDays, formatDisplayDate } from "@/lib/dates";
import { activityReportDue, officeTasks, reportDaysLate, schoolsNeedingAttention } from "@/lib/workspace/selectors";
import { levelTotal, mean, useProgramme, type ProgrammeRow } from "../programme";

const sum = (rows: ProgrammeRow[], key: keyof ProgrammeRow["workload"]) => rows.reduce((n, r) => n + r.workload[key], 0);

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

function SchoolProgressTable({ rows }: { rows: ProgrammeRow[] }) {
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
              <div className="flex w-40 items-center gap-3 md:w-auto"><Bar value={r.progress.overall} label={r.school.name} /><span className="w-10 text-right font-medium tabular-nums text-ink">{score(r.progress.overall)}</span></div>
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

/* ------------------------------------------------------ tabs, by role */

function PillarTables() {
  const { rows, pillars, measured } = useProgramme();
  const readiness = (["Foundation", "Growing", "Strong"] as const).map((stage) => ({
    stage,
    schools: rows.filter((r) => r.audit?.status === "locked" && getAuditStage(levelTotal(r.audit)) === stage).map((r) => r.school.name),
  }));
  const noBaseline = rows.filter((r) => r.audit?.status !== "locked").length;
  const gaps = rows
    .flatMap((r) => r.progress.pillars.filter((p) => p.score !== null && progressBand(p.score) === "needs_support").map((p) => ({ ...p, school: r.school })))
    .sort((a, b) => (a.score ?? 0) - (b.score ?? 0));
  return (
    <div className="space-y-5">
      <Section title="Pillar progress by school" description="Below 50% needs support. 50–74% is progressing. 75% and above is on track." flush>
        <Table caption="Pillar progress by school" head={["School", ...PILLARS.map((p) => ({ label: p.shortName, right: true })), { label: "Overall", right: true }]}>
          {rows.filter((r) => r.progress.overall !== null).map((r) => (
            <tr key={r.school.id}>
              <Td><Link href={`/school/${r.school.id}`} className="font-medium text-ink hover:text-primary hover:underline">{r.school.name}</Link></Td>
              {r.progress.pillars.map((p) => <Td key={p.pillarNumber} right className={p.band === "needs_support" ? "bg-danger-soft font-medium text-danger" : p.band === "progressing" ? "bg-attention-soft text-attention" : "text-ink"}>{p.score === null ? "No data" : score(p.score)}</Td>)}
              <Td right className="font-semibold text-ink">{score(r.progress.overall)}</Td>
            </tr>
          ))}
        </Table>
      </Section>
      <div className="grid items-start gap-5 lg:grid-cols-2">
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
    </div>
  );
}

function MentorTable() {
  const today = useToday();
  const { state, rows } = useProgramme();
  const mentors = state.users.filter((u) => u.internalRoles.includes("mentor")).map((m) => {
    const own = rows.filter((r) => r.mentor?.id === m.id);
    const reviewed = state.activities.filter((a) => a.report?.reviewedByName === m.fullName).length;
    const last = state.checkIns.filter((c) => c.mentorId === m.id).map((c) => c.heldOn).sort().at(-1);
    return { m, own, reviewed, waiting: sum(own, "reportsToReview") + sum(own, "evidenceToReview"), visits: state.visits.filter((v) => v.mentorId === m.id && v.month === `${today.slice(0, 7)}-01` && v.status !== "planned").length, last, progress: mean(own.map((r) => r.progress.overall)) };
  });
  return (
      <Section title="Mentor performance" flush>
        <Table caption="Mentor performance" head={["Mentor", { label: "Schools", right: true }, { label: "Reports reviewed", right: true }, { label: "Waiting for review", right: true }, { label: "Visits held this month", right: true }, "Last check-in", { label: "Average school progress", right: true }]}>
          {mentors.map((x) => (
            <tr key={x.m.id}><Td className="font-medium text-ink">{x.m.fullName}</Td><Td right>{x.own.length}</Td><Td right>{x.reviewed}</Td><Td right>{x.waiting}</Td><Td right>{x.visits}</Td><Td>{formatDisplayDate(x.last)}</Td><Td right>{score(x.progress)}</Td></tr>
          ))}
        </Table>
      </Section>
  );
}

function FollowUps() {
  const today = useToday();
  const { state } = useProgramme();
  const name = (id: string | null) => state.schools.find((s) => s.id === id)?.name ?? "Merapath";
  const overdue = state.activities.map((a) => ({ a, due: activityReportDue(state, a) })).map((x) => ({ ...x, late: reportDaysLate(state, x.a, x.due) })).filter((x) => x.late > 0).sort((x, y) => y.late - x.late);
  const approvals = state.activities.filter((a) => a.status === "submitted").sort((a, b) => a.plannedOn.localeCompare(b.plannedOn));
  const plans = state.annualPlans.filter((p) => p.status === "submitted");
  const evidence = state.evidenceItems.filter((e) => e.status === "returned" || e.status === "added");
  const visits = state.visits.filter((v) => v.status === "planned" && v.plannedOn <= addPlainDays(today, 30));
  return (
    <div className="space-y-5">
      <Section title="Overdue activity reports" flush>
        <Table caption="Overdue activity reports" empty="No reports are overdue." head={["Activity", "School", "Owner", "Due", { label: "Working days late", right: true }]}>
          {overdue.map(({ a, due, late }) => (
            <tr key={a.id}><Td><Link href={`/school/${a.schoolId}/activities/${a.id}`} className="font-medium text-ink hover:text-primary hover:underline">{a.title}</Link></Td><Td>{name(a.schoolId)}</Td><Td>{state.users.find((u) => u.id === a.teacherId)?.fullName}</Td><Td>{formatDisplayDate(due)}</Td><Td right className="font-medium text-danger">{late}</Td></tr>
          ))}
        </Table>
      </Section>
      <div className="grid items-start gap-5 lg:grid-cols-3">
        <Section title="Waiting for a Principal">
          <ul className="divide-y divide-border">
            {plans.map((p) => <QueueItem key={p.id} href={`/school/${p.schoolId}/plan`} title={`Year plan version ${p.version}`} detail={name(p.schoolId)} />)}
            {approvals.map((a) => <QueueItem key={a.id} href={`/school/${a.schoolId}/activities/${a.id}`} title={a.title} detail={`${name(a.schoolId)}, planned ${formatDisplayDate(a.plannedOn)}`} />)}
          </ul>
          {!plans.length && !approvals.length && <Muted>Nothing is waiting.</Muted>}
        </Section>
        <Section title="Evidence follow-ups">
          {evidence.length ? <ul className="divide-y divide-border">{evidence.map((e) => <QueueItem key={e.id} href={`/school/${e.schoolId}/evidence`} title={e.title} detail={name(e.schoolId)} aside={<StatusLabel status={e.status} />} />)}</ul> : <Muted>No evidence needs follow-up.</Muted>}
        </Section>
        <Section title="Upcoming mentor visits">
          {visits.length ? <ul className="divide-y divide-border">{visits.map((v) => <QueueItem key={v.id} href={`/school/${v.schoolId}/actions`} title={name(v.schoolId)} detail={state.users.find((u) => u.id === v.mentorId)?.fullName ?? ""} aside={<Due on={v.plannedOn} overdue={v.plannedOn < today} />} />)}</ul> : <Muted>No visits are planned in the next 30 days.</Muted>}
        </Section>
      </div>
    </div>
  );
}

function RecordTotals() {
  const { state, rows } = useProgramme();
  const activities = state.activities;
  const evidence = rows.filter((r) => r.school.status === "active").map((r) => r.evidence);
  const total = (k: "accepted" | "added" | "returned" | "missing") => evidence.reduce((n, e) => n + e[k], 0);
  const activityStatus = (["accepted", "report_submitted", "report_due", "approved", "submitted", "draft", "cancelled"] as const).map((s) => ({ s, n: activities.filter((a) => a.status === s).length }));
  return (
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
  );
}

/** FTSI office: decisions first, then the schools that need help, then the figures behind tabs. */
export function AdminHome() {
  const { state, session, rows, overall, measured } = useProgramme();
  const tasks = officeTasks(state, session.role);
  const attention = schoolsNeedingAttention(state);
  const tabs: TabItem[] = [
    { value: "schools", label: "Schools", content: <Section title="Progress by school" flush><SchoolProgressTable rows={rows} /></Section> },
    { value: "pillars", label: "Pillars", content: <PillarTables /> },
    ...(session.role === "ops" || session.role === "admin" ? [{ value: "follow-ups", label: "Follow-ups", content: <FollowUps /> }] : []),
    ...(session.role === "programme" ? [{ value: "mentors", label: "Mentors", content: <MentorTable /> }] : []),
    { value: "records", label: "Records", content: <RecordTotals /> },
  ];
  return (
    <div className="space-y-5">
      <PageHeader scene={3} title="Home" />
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Section title="Waiting for you"><TaskList items={tasks} empty={<>No decision is waiting. <Link href="/admin/schools" className="font-medium text-primary hover:underline">Look at the schools</Link> next.</>} /></Section>
        <Section title="Schools needing attention">
          <TaskList empty="No school needs attention." items={attention.map((r) => ({ id: r.school.id, title: r.school.name, detail: r.reasons.join(", "), href: r.school.status === "active" ? `/school/${r.school.id}` : `/admin/schools/${r.school.id}` }))} />
        </Section>
      </div>
      <StatRow items={[
        { label: "Active schools", value: `${rows.filter((r) => r.school.status === "active").length} of ${rows.length}`, href: "/admin/schools" },
        { label: "Average progress", value: score(overall), detail: `${measured} schools measured` },
        { label: "Overdue reports", value: sum(rows, "reportsOverdue"), tone: sum(rows, "reportsOverdue") ? "danger" : undefined },
      ]} />
      <Tabs label="Programme figures" items={tabs} />
    </div>
  );
}
