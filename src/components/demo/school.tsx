"use client";

import * as React from "react";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { NoPermissionState } from "@/components/shared/states";
import { PillarMark } from "@/components/shared/pillar-mark";
import { StatusLabel } from "@/components/shared/status-label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Table, Td } from "@/components/ui/table";
import { can } from "@/lib/auth/permissions";
import { IMPLEMENTATION_STAGES, OPERATING_CYCLE, PILLARS, getAuditStage } from "@/lib/constants/pillars";
import { formatDisplayDate } from "@/lib/dates";
import { canWorkOnActivity } from "@/lib/demo/engine";
import { ACTIVITY_TYPES, approvedPlan, workingPlan, currentProgress, cyclePosition, evidenceSummary, latestScorecard, liveSnapshot, recommendations, schoolAudit, schoolStages, schoolTasks, schoolWorkload } from "@/lib/demo/selectors";
import { SCORECARD_QUESTIONS } from "@/lib/demo/seed/reference";
import type { DemoActivity } from "@/lib/demo/types";
import { QUARTERS, QUARTER_LABELS, isQuarter } from "@/lib/programme-year";
import { levelTotal } from "./dashboards";
import { ActionForm, BandLabel, Bar, BarList, Due, Facts, Field, Muted, ReasonButton, Section, StatRow, announce, score } from "@/components/shared/kit";
import { EvidenceDecision, EvidenceSource, ReportDecision, ReportFacts } from "./reviews";
import { AddAction } from "./school-actions";
import { AuditPillarForm, AuditSummaryForm, BlockDatesButton, EvidenceButton, IndicatorsButton, LabWeekButton, LevelButton, PlanForm, ReportButton, StartAuditButton, UpdateButton } from "./school-forms";
import { useDemoSession } from "./shell";
import { TrendLine } from "./trend";

type P = { schoolId: string };
const useSchool = (schoolId: string) => {
  const demo = useDemoSession();
  return { ...demo, school: demo.state.schools.find((s) => s.id === schoolId)! };
};

export function SchoolHome({ schoolId }: P) {
  const { state, session, school } = useSchool(schoolId);
  const progress = currentProgress(state, schoolId);
  const w = schoolWorkload(state, schoolId);
  const ev = evidenceSummary(state, schoolId);
  const own = state.activities.filter((a) => a.schoolId === schoolId && a.status !== "cancelled");
  const accepted = own.filter((a) => a.status === "accepted");
  const tasks = schoolTasks(state, session, schoolId);
  const feedback = state.checkIns.filter((c) => c.schoolId === schoolId).sort((a, b) => b.heldOn.localeCompare(a.heldOn))[0];
  const released = state.scorecards.filter((s) => s.schoolId === schoolId && s.status === "released").sort((a, b) => b.period.localeCompare(a.period))[0];
  const base = `/school/${schoolId}`;
  return (
    <div className="space-y-6">
      <PageHeader title={school.name} description={`${school.city}, ${school.state}. Session ${school.sessionLabel}.`} actions={<StatusLabel status={school.status} />} />
      <StatRow items={[
        { label: "Transformation progress", value: score(progress.overall), detail: "Session to date" },
        { label: "Activities accepted", value: `${accepted.length} of ${own.length}`, href: `${base}/activities` },
        { label: "Evidence accepted", value: `${ev.accepted} of ${ev.total}`, href: `${base}/evidence` },
        { label: "Pending approvals", value: w.activitiesToApprove + w.plansToApprove, detail: "With the Principal" },
        { label: "Overdue reports", value: w.reportsOverdue, tone: w.reportsOverdue ? "danger" : undefined },
        ...(session.role === "teacher" ? [] : [{ label: "Latest scorecard", value: released ? score(released.snapshot?.overall) : "None", detail: released ? QUARTER_LABELS[released.period] : "Not released", href: `${base}/scorecards` }]),
      ]} />
      <Section title="Implementation journey">
        <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-8">
          {schoolStages(state, schoolId).map((s, i) => (
            <li key={s.key} aria-current={s.status === "current" ? "step" : undefined} className={`border-t-2 pt-2 ${s.status === "upcoming" ? "border-border" : "border-primary"}`}>
              <p className="text-sm font-medium text-ink">{i + 1}. {IMPLEMENTATION_STAGES[i]?.name}</p>
              <p className="text-xs text-ink-muted">{s.status === "current" ? "Current. " : ""}{s.detail}</p>
            </li>
          ))}
        </ol>
      </Section>
      <section aria-label="Six pillars" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {progress.pillars.map((p) => (
          <Link key={p.pillarNumber} href={`${base}/pillars/${p.pillarNumber}`} className="space-y-3 rounded-lg border border-border bg-surface p-4 hover:border-primary">
            <div className="flex items-start justify-between gap-2"><span className="text-sm font-semibold text-ink">{PILLARS[p.pillarNumber - 1]?.name}</span><BandLabel band={p.band} /></div>
            <div className="flex items-center gap-3"><Bar value={p.score} label="Progress" /><span className="text-sm font-semibold tabular-nums">{score(p.score)}</span></div>
            <p className="text-xs text-ink-muted">{p.acceptedActivities} of {p.plannedActivities} activities accepted to date</p>
          </Link>
        ))}
      </section>
      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Your upcoming tasks">
          {tasks.length ? <ul className="divide-y divide-border">{tasks.slice(0, 6).map((t) => <li key={t.id} className="flex items-center justify-between gap-3 py-2.5"><div><Link href={t.href} className="text-sm font-medium text-ink hover:text-primary hover:underline">{t.title}</Link><p className="text-xs text-ink-muted">{t.detail}</p></div>{t.dueOn && <Due on={t.dueOn} overdue={t.overdue} />}</li>)}</ul> : <Muted>Nothing is waiting for this account.</Muted>}
        </Section>
        <Section title="Latest mentor feedback">
          {feedback ? <Facts items={[["Date", formatDisplayDate(feedback.heldOn)], ["Done", feedback.done], ["Next step", feedback.nextStep]]} /> : <Muted>No check-in has been recorded.</Muted>}
        </Section>
      </div>
    </div>
  );
}

function ActivityTable({ rows }: { rows: DemoActivity[] }) {
  const { state } = useDemoSession();
  return (
    <Table caption="Activities" empty="No activities match." head={["Activity", "Pillar", "Owner", "Planned", "Status"]}>
      {rows.map((a) => <tr key={a.id}><Td><Link href={`/school/${a.schoolId}/activities/${a.id}`} className="font-medium text-ink hover:text-primary hover:underline">{a.title}</Link></Td><Td>{PILLARS[a.pillarNumber - 1]?.shortName}</Td><Td>{state.users.find((u) => u.id === a.teacherId)?.fullName}</Td><Td className="whitespace-nowrap">{formatDisplayDate(a.plannedOn)}</Td><Td><StatusLabel status={a.status} /></Td></tr>)}
    </Table>
  );
}
const byDate = (a: DemoActivity, b: DemoActivity) => b.plannedOn.localeCompare(a.plannedOn);

export function SchoolPillar({ schoolId, number }: P & { number: number }) {
  const { state } = useSchool(schoolId);
  const pillar = PILLARS.find((p) => p.number === number);
  const progress = currentProgress(state, schoolId);
  const p = progress.pillars[number - 1];
  if (!pillar || !p) return <NoPermissionState message="We could not find that pillar." backHref={`/school/${schoolId}`} backLabel="Back to school" />;
  const advice = recommendations(state, schoolId, progress.pillars).find((r) => r.pillarNumber === number);
  return (
    <div className="space-y-6">
      <PageHeader title={pillar.name} breadcrumbs={[{ label: "School dashboard", href: `/school/${schoolId}` }, { label: `Pillar ${number}` }]} actions={<BandLabel band={p.band} />} />
      <StatRow items={[{ label: "Progress", value: score(p.score) }, { label: "Activities accepted", value: `${p.acceptedActivities} of ${p.plannedActivities}`, detail: "Planned to date" }, { label: "Evidence accepted", value: `${p.acceptedEvidence} of ${p.expectedEvidence}`, detail: "Expected by now" }]} />
      {advice && <Section title="Recommended action" action={<AddAction schoolId={schoolId} pillarNumber={number} title={advice.action} />}><p className="text-sm text-ink">{advice.gap}. {advice.action}</p></Section>}
      <Section title="Activities" flush><ActivityTable rows={state.activities.filter((a) => a.schoolId === schoolId && a.pillarNumber === number).sort(byDate)} /></Section>
    </div>
  );
}

export function SchoolActivities({ schoolId }: P) {
  const { state, session, school } = useSchool(schoolId);
  const [pillar, setPillar] = React.useState("all");
  const rows = state.activities.filter((a) => a.schoolId === schoolId && (pillar === "all" || a.pillarNumber === Number(pillar))).sort(byDate);
  return (
    <div className="space-y-6">
      <PageHeader title="Activities" description="Only reports accepted by the mentor count towards the scorecard." actions={can(session.role, "activity.create") && school.status === "active" && approvedPlan(state, schoolId) && <Button asChild size="sm"><Link href={`/school/${schoolId}/activities/new`}>Create activity</Link></Button>} />
      <Select aria-label="Filter by pillar" value={pillar} onChange={(e) => setPillar(e.target.value)} className="sm:max-w-72"><option value="all">All pillars</option>{PILLARS.map((p) => <option key={p.number} value={p.number}>{p.name}</option>)}</Select>
      <Section title={`${rows.length} activities`} flush><ActivityTable rows={rows} /></Section>
    </div>
  );
}

function ActivityDecision({ activity: a }: { activity: DemoActivity }) {
  const { session, run } = useDemoSession();
  if (a.status !== "submitted" || !can(session.role, "activity.decide")) return null;
  return <div className="flex gap-2"><ReasonButton label="Return" title="Return this activity?" onSubmit={(reason) => run("decideActivity", { id: a.id, approve: false, reason })} /><Button size="sm" onClick={() => announce(run("decideActivity", { id: a.id, approve: true }))}>Approve</Button></div>;
}

export function SchoolActivity({ schoolId, id }: P & { id: string }) {
  const { state, session, school, run } = useSchool(schoolId);
  const a = state.activities.find((x) => x.id === id && x.schoolId === schoolId);
  if (!a) return <NoPermissionState message="We could not find that activity." backHref={`/school/${schoolId}/activities`} backLabel="Back to activities" />;
  const at = cyclePosition(a);
  const mine = school.status === "active" && canWorkOnActivity(state, session, a);
  const open = ["approved", "report_due"].includes(a.status);
  const cancellable = !a.report && (open || a.status === "draft" || a.status === "submitted") && school.status === "active" && (mine || can(session.role, "activity.decide"));
  return (
    <div className="space-y-6">
      <PageHeader title={a.title} description={ACTIVITY_TYPES[a.type].label} breadcrumbs={[{ label: "Activities", href: `/school/${schoolId}/activities` }, { label: a.title }]} actions={<><StatusLabel status={a.status} /><ActivityDecision activity={a} />{cancellable && <ReasonButton label="Cancel activity" title="Cancel this activity?" description="It stays in the records as cancelled." variant="ghost" onSubmit={(reason) => run("cancelActivity", { id: a.id, reason })} />}{mine && a.status === "draft" && <Button asChild size="sm"><Link href={`/school/${schoolId}/activities/${a.id}/edit`}>Edit draft</Link></Button>}</>} />
      {at >= 0 && <ol className="grid grid-cols-5 gap-2">{OPERATING_CYCLE.map((c, i) => <li key={c} aria-current={i === at ? "step" : undefined} className={`border-t-2 pt-1.5 text-xs sm:text-sm ${i <= at ? "border-primary font-medium text-ink" : "border-border text-ink-muted"}`}>{c}</li>)}</ol>}
      {(a.returnReason ?? a.cancelReason) && <Section title="Reason recorded"><p className="text-sm">{a.returnReason ?? a.cancelReason}</p></Section>}
      <Section title="Plan">
        <Facts items={[["Pillar", PILLARS[a.pillarNumber - 1]?.name], ["Objective", a.objective], ["Expected outcome", a.expectedOutcome], ["Date and time", `${formatDisplayDate(a.plannedOn)}, ${a.startTime}`], ["Venue", a.venue], ["Owner", state.users.find((u) => u.id === a.teacherId)?.fullName], ["Classes", a.sectionsCovered.join(", ") || "Teachers only"], ["Approved by", a.approvedByName]]} />
        <ul className="mt-5 grid gap-2 border-t border-border pt-4 text-sm sm:grid-cols-2">{a.checks.map((c) => <li key={c.key} className="flex justify-between gap-3"><span>{c.label}</span><Badge variant={c.isDone ? "success" : "neutral"}>{c.isDone ? "Done" : "Open"}</Badge></li>)}</ul>
      </Section>
      {(a.updates.length > 0 || (mine && open)) && <Section title="Implementation updates" action={mine && open && <UpdateButton activity={a} />}>{!a.updates.length && <Muted>No updates yet.</Muted>}<ul className="space-y-2 text-sm">{a.updates.map((u) => <li key={u.id}>{u.text} <span className="text-xs text-ink-muted">{u.byName}, {formatDisplayDate(u.at)}</span></li>)}</ul></Section>}
      <Section title="Activity report" action={a.status === "report_submitted" && can(session.role, "report.review") ? <ReportDecision activity={a} /> : mine && a.status === "report_due" && <ReportButton activity={a} />}>
        {a.report ? <><ReportFacts activity={a} />{a.report.reviewNote && <p className="mt-4 border-t border-border pt-3 text-sm"><span className="text-ink-muted">Mentor feedback: </span>{a.report.reviewNote}</p>}</> : <Muted>{a.status === "approved" ? `The report opens on ${formatDisplayDate(a.plannedOn)}, the planned date.` : "No report has been submitted."}</Muted>}
      </Section>
    </div>
  );
}

export function SchoolAudit({ schoolId }: P) {
  const { state, session, school, run } = useSchool(schoolId);
  const audit = schoolAudit(state, schoolId);
  if (!audit) return <><PageHeader title="Readiness audit" actions={school.status === "active" && can(session.role, "audit.edit") && <StartAuditButton schoolId={schoolId} />} /><Muted>The readiness audit has not started.</Muted></>;
  const total = levelTotal(audit);
  const editing = audit.status === "draft" && school.status === "active" && can(session.role, "audit.edit");
  const complete = Object.keys(audit.pillarLevels).length === 6;
  return (
    <div className="space-y-6">
      <PageHeader title="Readiness audit" description="Three questions for each pillar. The baseline locks when the Principal and mentor have both signed." actions={<><StatusLabel status={audit.status} />{["verified", "principal_signed"].includes(audit.status) && can(session.role, "audit.sign") && <ReasonButton label="Return audit" title="Return this audit for correction?" description="Existing signatures are cleared." onSubmit={(reason) => run("returnAudit", { schoolId, reason })} />}{audit.status !== "locked" && can(session.role, "audit.sign") && !(session.role === "mentor" ? audit.signedByMentorAt : audit.signedByPrincipalAt) && <Button size="sm" onClick={() => announce(run("signAudit", { schoolId }))}>Sign audit</Button>}</>} />
      <StatRow items={[{ label: "Answered", value: `${audit.answers.length} of 18` }, { label: "Baseline", value: complete ? `${total}/24` : "Incomplete", detail: complete ? getAuditStage(total) : undefined }, { label: "Visit date", value: formatDisplayDate(audit.visitOn) }]} />
      {audit.returnReason && <Section title="Returned for correction"><p className="text-sm">{audit.returnReason}</p></Section>}
      <Section title={editing ? "Priority gaps and surveys" : "Priority gaps"}>{editing ? <AuditSummaryForm schoolId={schoolId} audit={audit} /> : <ul className="list-disc space-y-1 pl-5 text-sm">{audit.gaps.map((g) => <li key={g}>{g}</li>)}</ul>}</Section>
      {PILLARS.map((p) => (
        <Section key={p.number} title={p.name} action={<div className="flex items-center gap-2"><Badge variant="primary">{audit.pillarLevels[p.number] ? `Level ${audit.pillarLevels[p.number]!.level} of 4` : "Not complete"}</Badge>{editing && session.role === "mentor" && audit.pillarLevels[p.number] && <LevelButton schoolId={schoolId} pillarNumber={p.number} level={audit.pillarLevels[p.number]!.level} />}</div>} flush={!editing}>
          {editing ? <AuditPillarForm schoolId={schoolId} audit={audit} pillarNumber={p.number} /> :
          <Table caption={p.name} head={["Question", "Answer", "Note"]}>
            {state.auditQuestions.filter((q) => q.pillarNumber === p.number).map((q) => { const x = audit.answers.find((y) => y.questionId === q.id); return <tr key={q.id}><Td className="text-ink">{q.text}</Td><Td className="capitalize">{x?.answer ?? "Not answered"}</Td><Td>{x?.note}</Td></tr>; })}
          </Table>}
        </Section>
      ))}
    </div>
  );
}

export function SchoolPlan({ schoolId }: P) {
  const { state, session, school, run } = useSchool(schoolId);
  const editor = school.status === "active" && can(session.role, "plan.edit");
  const canStart = editor && !workingPlan(state, schoolId) && schoolAudit(state, schoolId)?.status === "locked";
  const plans = state.annualPlans.filter((p) => p.schoolId === schoolId).sort((a, b) => b.version - a.version);
  const [picked, setPicked] = React.useState("");
  const plan = plans.find((p) => p.id === picked) ?? plans[0];
  if (!plan) return <><PageHeader title="Annual plan" actions={canStart && <Button size="sm" onClick={() => announce(run("startPlan", { schoolId }))}>Start annual plan</Button>} /><Muted>No annual plan yet. Planning starts after the readiness baseline is locked.</Muted></>;
  return (
    <div className="space-y-6">
      <PageHeader title="Annual plan" description={`Version ${plan.version}. ${plan.decidedByName ? `Approved by ${plan.decidedByName} on ${formatDisplayDate(plan.decidedAt)}.` : ""}`} actions={<><StatusLabel status={plan.status} />{plan.status === "submitted" && can(session.role, "plan.decide") && <><ReasonButton label="Return" title="Return this plan?" onSubmit={(reason) => run("decidePlan", { id: plan.id, approve: false, reason })} /><Button size="sm" onClick={() => announce(run("decidePlan", { id: plan.id, approve: true }))}>Approve plan</Button></>}{canStart && <Button size="sm" variant="secondary" onClick={() => { if (announce(run("startPlan", { schoolId })).ok) setPicked(""); }}>Start a revision</Button>}</>} />
      {plan.returnReason && plan.status === "draft" && <Section title="Returned by the Principal"><p className="text-sm">{plan.returnReason}</p></Section>}
      {plans.length > 1 && <Select aria-label="Plan version" value={plan.id} onChange={(e) => setPicked(e.target.value)} className="sm:max-w-60">{plans.map((p) => <option key={p.id} value={p.id}>Version {p.version} ({p.status})</option>)}</Select>}
      {plan.status === "draft" && editor ? <Section title={`Edit version ${plan.version}`}><PlanForm key={plan.id} schoolId={schoolId} plan={plan} /></Section> : <>
      <Section title="School goals"><ol className="list-decimal space-y-1 pl-5 text-sm">{plan.goals.map((g) => <li key={g}>{g}</li>)}</ol></Section>
      <div className="grid gap-6 lg:grid-cols-2">
        {PILLARS.map((p) => (
          <Section key={p.number} title={p.name} description={plan.startsLaterPillars[p.number]} flush>
            <Table caption={`${p.name} targets`} head={["Target", { label: "Suggested", right: true }, { label: "Agreed", right: true }]}>
              {plan.targets.filter((t) => t.pillarNumber === p.number).map((t) => <tr key={t.id}><Td className="text-ink">{t.label}</Td><Td right>{t.suggestedValue}{t.unit === "%" ? "%" : ""}</Td><Td right className="font-medium text-ink">{t.agreedValue}{t.unit === "%" ? "%" : ""}</Td></tr>)}
            </Table>
          </Section>
        ))}
      </div>
      </>}
    </div>
  );
}

export function SchoolCalendar({ schoolId }: P) {
  const { state, session, school, run } = useSchool(schoolId);
  const canBlock = school.status === "active" && can(session.role, "calendar.block");
  const blocked = state.blockedDates.filter((b) => b.schoolId === schoolId).sort((a, b) => a.startsOn.localeCompare(b.startsOn));
  return (
    <div className="space-y-6">
      <PageHeader title="Calendar" description="Planned activities and dates the school has blocked." actions={canBlock && <BlockDatesButton school={school} />} />
      <Section title="Blocked dates" flush><Table caption="Blocked dates" head={["Reason", "Type", "From", "To", ...(canBlock ? [{ label: "Action", right: true }] : [])]}>{blocked.map((b) => <tr key={b.id}><Td className="font-medium text-ink">{b.label}</Td><Td className="capitalize">{b.kind}</Td><Td>{formatDisplayDate(b.startsOn)}</Td><Td>{formatDisplayDate(b.endsOn)}</Td>{canBlock && <Td right><Button size="sm" variant="ghost" onClick={() => announce(run("removeBlockedDate", { id: b.id }))}>Remove</Button></Td>}</tr>)}</Table></Section>
      <Section title="Activities in date order" flush><ActivityTable rows={state.activities.filter((a) => a.schoolId === schoolId).sort((a, b) => a.plannedOn.localeCompare(b.plannedOn))} /></Section>
    </div>
  );
}

export function SchoolEvidence({ schoolId }: P) {
  const { state, session, user, school } = useSchool(schoolId);
  const canAdd = (pillar: number | null) => school.status === "active" && can(session.role, "evidence.add") && (session.role !== "pillar_lead" || school.pillarLeads.some((l) => l.userId === user.id && l.pillarNumber === pillar));
  const ev = evidenceSummary(state, schoolId);
  return (
    <div className="space-y-6">
      <PageHeader title="Evidence" description="Student media stays in the school's own storage. Only verified links are recorded here." />
      <StatRow items={[{ label: "Accepted", value: ev.accepted }, { label: "In review", value: ev.added }, { label: "Returned", value: ev.returned }, { label: "Missing", value: ev.missing }]} />
      <Section title={`${ev.total} checklist items`} flush>
        <Table caption="Evidence checklist" head={["Item", "Source", "Status", { label: "Action", right: true }]}>
          {state.evidenceRequirements.map((r) => {
            const items = state.evidenceItems.filter((e) => e.schoolId === schoolId && e.requirementId === r.id);
            const item = items.find((e) => e.status === "accepted") ?? items[0];
            return <tr key={r.id}><Td><p className="font-medium text-ink">{r.label}</p><PillarMark number={r.pillarNumber} />{item?.reviewNote && <p className="text-xs text-ink">Mentor: {item.reviewNote}</p>}</Td><Td>{item && <EvidenceSource item={item} />}</Td><Td><StatusLabel status={item?.status ?? "missing"} /></Td><Td right>{item?.status === "added" && can(session.role, "evidence.review") && <EvidenceDecision item={item} />}{canAdd(r.pillarNumber) && (!item || item.status === "returned") && <EvidenceButton schoolId={schoolId} requirementId={r.id} existing={item} />}</Td></tr>;
          })}
        </Table>
      </Section>
    </div>
  );
}

export function SchoolLab({ schoolId }: P) {
  const { state, session, school } = useSchool(schoolId);
  const logs = state.labLogs.filter((l) => l.schoolId === schoolId).sort((a, b) => b.weekStartsOn.localeCompare(a.weekStartsOn));
  return <div className="space-y-6"><PageHeader title="Lab use" description="Timetabled lab periods that were used, by week." actions={school.status === "active" && can(session.role, "lab.log") && <LabWeekButton schoolId={schoolId} />} /><Section title="Weekly record">{logs.length ? <BarList items={logs.map((l) => ({ label: `Week of ${formatDisplayDate(l.weekStartsOn)}`, value: (l.used / l.timetabled) * 100, note: `${l.used} of ${l.timetabled}` }))} /> : <Muted>No lab weeks recorded.</Muted>}</Section></div>;
}

export function SchoolApprovals({ schoolId }: P) {
  const { state } = useSchool(schoolId);
  const activities = state.activities.filter((a) => a.schoolId === schoolId && a.status === "submitted");
  const plans = state.annualPlans.filter((p) => p.schoolId === schoolId && p.status === "submitted");
  const cards = state.scorecards.filter((s) => s.schoolId === schoolId && s.status === "ready" && !s.principalSignedAt);
  return (
    <div className="space-y-6">
      <PageHeader title="Approvals" description="Everything waiting for the Principal's decision." />
      {!activities.length && !plans.length && !cards.length && <Muted>No decisions are waiting.</Muted>}
      {plans.map((p) => <Section key={p.id} title={`Annual plan version ${p.version}`} action={<Button asChild size="sm"><Link href={`/school/${schoolId}/plan`}>Review plan</Link></Button>}><Muted>Submitted {formatDisplayDate(p.submittedAt)}</Muted></Section>)}
      {cards.map((s) => <Section key={s.id} title={`${QUARTER_LABELS[s.period]} scorecard`} action={<Button asChild size="sm"><Link href={`/school/${schoolId}/scorecards/${s.period}`}>Review and sign</Link></Button>}><Muted>Prepared by {s.preparedByName}</Muted></Section>)}
      {activities.map((a) => <Section key={a.id} title={a.title} action={<ActivityDecision activity={a} />}><Facts items={[["Objective", a.objective], ["Planned", formatDisplayDate(a.plannedOn)], ["Venue", a.venue]]} /></Section>)}
    </div>
  );
}

export function SchoolScorecards({ schoolId }: P) {
  const { state, session, school } = useSchool(schoolId);
  const rows = QUARTERS.map((q) => ({ q, card: latestScorecard(state, schoolId, q) }));
  const value = (r: (typeof rows)[number]) => r.card?.snapshot?.overall ?? (r.card ? liveSnapshot(state, schoolId, r.q).overall : null);
  return (
    <div className="space-y-6">
      <PageHeader title="Scorecards" description="Progress over the April to March session." actions={school.status === "active" && approvedPlan(state, schoolId) && can(session.role, "scorecard.prepare") && <IndicatorsButton schoolId={schoolId} />} />
      <Section title="Overall progress by quarter"><TrendLine points={rows.map((r) => ({ label: QUARTER_LABELS[r.q], value: value(r), note: r.card?.snapshot ? "Frozen figures" : r.card ? "Live, not yet prepared" : "Not started" }))} /></Section>
      <Section title="Quarterly scorecards" flush><Table caption="Quarterly scorecards" head={["Quarter", "Status", { label: "Overall", right: true }]}>{rows.map((r) => <tr key={r.q}><Td>{r.card ? <Link className="font-medium text-primary hover:underline" href={`/school/${schoolId}/scorecards/${r.q}`}>{QUARTER_LABELS[r.q]}</Link> : QUARTER_LABELS[r.q]}</Td><Td>{r.card ? <StatusLabel status={r.card.status} /> : "Not started"}</Td><Td right>{score(value(r))}</Td></tr>)}</Table></Section>
    </div>
  );
}

export function SchoolScorecard({ schoolId, period }: P & { period: string }) {
  const { state, session, run } = useSchool(schoolId);
  const card = isQuarter(period) ? latestScorecard(state, schoolId, period) : undefined;
  if (!card) return <NoPermissionState message="This scorecard has not started." backHref={`/school/${schoolId}/scorecards`} backLabel="Back to scorecards" />;
  const data = card.snapshot ?? liveSnapshot(state, schoolId, card.period);
  const advice = recommendations(state, schoolId, data.pillars);
  const strengths = data.pillars.filter((p) => p.band === "on_track");
  const sign = card.status === "ready" && can(session.role, "scorecard.sign") && (session.role === "principal" ? !card.principalSignedAt : !card.mentorSignedAt);
  return (
    <div className="space-y-6">
      <PageHeader title={`${QUARTER_LABELS[card.period]} scorecard`} description={card.snapshot ? `Version ${card.version}. Figures were frozen on ${formatDisplayDate(card.snapshot.capturedAt)}.` : "Live figures. They freeze when the Coordinator prepares the scorecard."} breadcrumbs={[{ label: "Scorecards", href: `/school/${schoolId}/scorecards` }, { label: card.period.toUpperCase() }]} actions={<><StatusLabel status={card.status} />{card.status === "draft" && can(session.role, "scorecard.prepare") && <Button size="sm" onClick={() => announce(run("prepareScorecard", { schoolId, period: card.period }))}>Prepare scorecard</Button>}{card.status === "signed" && can(session.role, "scorecard.release") && <Button size="sm" onClick={() => announce(run("releaseScorecard", { id: card.id }))}>Release</Button>}</>} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Section title={`Overall ${score(data.overall)}`} description="Six-pillar progress"><BarList items={data.pillars.map((p) => ({ label: PILLARS[p.pillarNumber - 1]!.name, value: p.score, note: <BandLabel band={p.band} /> }))} /></Section>
        <Section title="Performance areas" flush><Table caption="Performance areas" head={["Area", { label: "Result", right: true }]}>{data.metrics.map((m) => <tr key={m.areaKey}><Td className="text-ink">{m.label}</Td><Td right className="font-medium text-ink">{m.displayValue}</Td></tr>)}</Table></Section>
      </div>
      <Section title="Strengths"><p className="text-sm">{strengths.map((p) => PILLARS[p.pillarNumber - 1]?.name).join(", ") || "No pillar is on track yet."}</p></Section>
      <Section title="Gaps and recommended actions">{advice.length ? <ul className="divide-y divide-border">{advice.map((r) => <li key={r.pillarNumber} className="flex flex-wrap items-center justify-between gap-3 py-3"><div className="max-w-2xl text-sm"><p className="font-medium text-ink">{PILLARS[r.pillarNumber - 1]?.name}: {r.gap}</p><p className="text-ink-muted">{r.action}</p></div><AddAction schoolId={schoolId} pillarNumber={r.pillarNumber} title={r.action} source="scorecard" /></li>)}</ul> : <Muted>All pillars are on track.</Muted>}</Section>
      <Section title="Review and sign-off">
        {sign ? (
          <div className="space-y-4"><ActionForm submitLabel="Sign scorecard" onSubmit={(v) => run("signScorecard", { id: card.id, answers: Object.fromEntries(SCORECARD_QUESTIONS.map((q) => [q.key, v.text(q.key)])) })}>
            {session.role === "principal" && SCORECARD_QUESTIONS.map((q) => <Field key={q.key} label={q.text}><Textarea name={q.key} defaultValue={card.answers[q.key]} /></Field>)}
          </ActionForm><div className="flex justify-end"><ReasonButton label="Return scorecard" title="Return this scorecard?" description="The frozen figures and any signature are cleared so the Coordinator can prepare it again." onSubmit={(reason) => run("returnScorecard", { id: card.id, reason })} /></div></div>
        ) : (
          <Facts items={[...SCORECARD_QUESTIONS.filter((q) => card.answers[q.key]).map((q): [string, string | undefined] => [q.text, card.answers[q.key]]), ["Principal", card.principalSignedByName ?? "Not signed"], ["Mentor", card.mentorSignedByName ?? "Not signed"], ["Released by", card.releasedByName ?? "Not released"]]} />
        )}
      </Section>
    </div>
  );
}
