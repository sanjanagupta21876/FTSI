"use client";

import * as React from "react";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { NoPermissionState } from "@/components/shared/states";
import { StatusLabel } from "@/components/shared/status-label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Table, Td } from "@/components/ui/table";
import { can } from "@/lib/auth/permissions";
import { OPERATING_CYCLE, PILLARS } from "@/lib/constants/pillars";
import { formatDisplayDate } from "@/lib/dates";
import { canWorkOnActivity } from "@/lib/workspace/selectors";
import { ACTIVITY_TYPES, approvedPlan, workingPlan, currentProgress, cyclePosition, latestScorecard, liveSnapshot, recommendations, schoolAudit } from "@/lib/workspace/selectors";
import { SCORECARD_QUESTIONS } from "@/lib/workspace/reference";
import type { ActivityRecord } from "@/lib/workspace/types";
import { QUARTERS, QUARTER_LABELS, isQuarter } from "@/lib/programme-year";
import { ActionButton, ActionForm, BandLabel, BarList, Facts, Field, Muted, ReasonButton, Section, StatRow, score } from "@/components/shared/kit";
import { ReportDecision, ReportFacts } from "./reviews";
import { AddAction } from "./school-actions";
import { IndicatorsButton, LabWeekButton, PlanForm, ReportButton, UpdateButton } from "./school-forms";
import { ActivityList } from "./school-activities";
import { useWorkspace } from "@/components/workspace/context";
import { TrendLine } from "./trend";

type P = { schoolId: string };
const useSchool = (schoolId: string) => {
  const demo = useWorkspace();
  return { ...demo, school: demo.state.schools.find((s) => s.id === schoolId)! };
};

export function SchoolPillar({ schoolId, number }: P & { number: number }) {
  const { state } = useSchool(schoolId);
  const pillar = PILLARS.find((p) => p.number === number);
  const progress = currentProgress(state, schoolId);
  const p = progress.pillars[number - 1];
  if (!pillar || !p) return <NoPermissionState message="We could not find that pillar." backHref={`/school/${schoolId}`} backLabel="Back to school" />;
  const advice = recommendations(state, schoolId, progress.pillars).find((r) => r.pillarNumber === number);
  return (
    <div className="space-y-6">
      <PageHeader title={pillar.name} breadcrumbs={[{ label: "Home", href: `/school/${schoolId}` }, { label: `Pillar ${number}` }]} actions={<BandLabel band={p.band} />} />
      <StatRow items={[{ label: "Progress", value: score(p.score) }, { label: "Activities accepted", value: `${p.acceptedActivities} of ${p.plannedActivities}`, detail: "Planned to date" }, { label: "Evidence accepted", value: `${p.acceptedEvidence} of ${p.expectedEvidence}`, detail: "Expected by now" }]} />
      {advice && <Section title="Recommended action" action={<AddAction schoolId={schoolId} pillarNumber={number} title={advice.action} />}><p className="text-sm text-ink">{advice.gap}. {advice.action}</p></Section>}
      <Section title="Activities" flush><ActivityList rows={state.activities.filter((a) => a.schoolId === schoolId && a.pillarNumber === number).sort((a, b) => b.plannedOn.localeCompare(a.plannedOn))} hidePillar /></Section>
    </div>
  );
}

function ActivityDecision({ activity: a }: { activity: ActivityRecord }) {
  const { session, run } = useWorkspace();
  if (a.status !== "submitted" || !can(session.role, "activity.decide")) return null;
  return <div className="flex gap-2"><ReasonButton label="Return" title="Return this activity?" onSubmit={(reason) => run("decideActivity", { id: a.id, approve: false, reason })} /><ActionButton size="sm" onAction={() => run("decideActivity", { id: a.id, approve: true })}>Approve</ActionButton></div>;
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
        <Facts items={[["Pillar", <Link key="pillar" href={`/school/${schoolId}/pillars/${a.pillarNumber}`} className="text-primary hover:underline">{PILLARS[a.pillarNumber - 1]?.name}</Link>], ["Objective", a.objective], ["Expected outcome", a.expectedOutcome], ["Date and time", `${formatDisplayDate(a.plannedOn)}, ${a.startTime}`], ["Venue", a.venue], ["Owner", state.users.find((u) => u.id === a.teacherId)?.fullName], ["Classes", a.sectionsCovered.join(", ") || "Teachers only"], ["Approved by", a.approvedByName]]} />
        <ul className="mt-5 grid gap-2 border-t border-border pt-4 text-sm sm:grid-cols-2">{a.checks.map((c) => <li key={c.key} className="flex justify-between gap-3"><span>{c.label}</span><Badge variant={c.isDone ? "success" : "neutral"}>{c.isDone ? "Done" : "Open"}</Badge></li>)}</ul>
      </Section>
      {(a.updates.length > 0 || (mine && open)) && <Section title="Implementation updates" action={mine && open && <UpdateButton activity={a} />}>{!a.updates.length && <Muted>No updates yet.</Muted>}<ul className="space-y-2 text-sm">{a.updates.map((u) => <li key={u.id}>{u.text} <span className="text-xs text-ink-muted">{u.byName}, {formatDisplayDate(u.at)}</span></li>)}</ul></Section>}
      <Section title="Activity report" action={a.status === "report_submitted" && can(session.role, "report.review") ? <ReportDecision activity={a} /> : mine && a.status === "report_due" && <ReportButton activity={a} />}>
        {a.report ? <><ReportFacts activity={a} />{a.report.reviewNote && <p className="mt-4 border-t border-border pt-3 text-sm"><span className="text-ink-muted">Mentor feedback: </span>{a.report.reviewNote}</p>}</> : <Muted>{a.status === "approved" ? `The report opens on ${formatDisplayDate(a.plannedOn)}, the planned date.` : "No report has been submitted."}</Muted>}
      </Section>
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
  if (!plan) return <><PageHeader title="Year plan" actions={canStart && <ActionButton size="sm" onAction={() => run("startPlan", { schoolId })}>Start year plan</ActionButton>} /><Muted>No year plan yet. Planning starts after the readiness baseline is locked.</Muted></>;
  return (
    <div className="space-y-6">
      <PageHeader title="Year plan" description={`Version ${plan.version}. ${plan.decidedByName ? `Approved by ${plan.decidedByName} on ${formatDisplayDate(plan.decidedAt)}.` : ""}`} actions={<><StatusLabel status={plan.status} />{plan.status === "submitted" && can(session.role, "plan.decide") && <><ReasonButton label="Return" title="Return this plan?" onSubmit={(reason) => run("decidePlan", { id: plan.id, approve: false, reason })} /><ActionButton size="sm" onAction={() => run("decidePlan", { id: plan.id, approve: true })}>Approve plan</ActionButton></>}{canStart && <ActionButton size="sm" variant="secondary" onAction={() => run("startPlan", { schoolId })} onDone={() => setPicked("")}>Start a revision</ActionButton>}</>} />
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
      {plans.map((p) => <Section key={p.id} title={`Year plan version ${p.version}`} action={<Button asChild size="sm"><Link href={`/school/${schoolId}/plan`}>Review plan</Link></Button>}><Muted>Submitted {formatDisplayDate(p.submittedAt)}</Muted></Section>)}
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
      <PageHeader title={`${QUARTER_LABELS[card.period]} scorecard`} description={card.snapshot ? `Version ${card.version}. Figures were frozen on ${formatDisplayDate(card.snapshot.capturedAt)}.` : "Live figures. They freeze when the Coordinator prepares the scorecard."} breadcrumbs={[{ label: "Scorecards", href: `/school/${schoolId}/scorecards` }, { label: card.period.toUpperCase() }]} actions={<><StatusLabel status={card.status} />{card.status === "draft" && can(session.role, "scorecard.prepare") && <ActionButton size="sm" onAction={() => run("prepareScorecard", { schoolId, period: card.period })}>Prepare scorecard</ActionButton>}{card.status === "signed" && can(session.role, "scorecard.release") && <ActionButton size="sm" onAction={() => run("releaseScorecard", { id: card.id })}>Release</ActionButton>}</>} />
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
