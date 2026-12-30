"use client";

import * as React from "react";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { NoPermissionState } from "@/components/shared/states";
import { StatusLabel } from "@/components/shared/status-label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Table, Td } from "@/components/ui/table";
import { can } from "@/lib/auth/permissions";
import { PILLARS } from "@/lib/constants/pillars";
import { formatDisplayDate } from "@/lib/dates";
import { approvedPlan, currentProgress, latestScorecard, liveSnapshot, recommendations } from "@/lib/workspace/selectors";
import { SCORECARD_QUESTIONS } from "@/lib/workspace/reference";
import { QUARTERS, QUARTER_LABELS, isQuarter } from "@/lib/programme-year";
import { ActionButton, ActionForm, BandLabel, BarList, Facts, Field, Muted, ReasonButton, Section, StatRow, score } from "@/components/shared/kit";
import { HelpThread } from "./help";
import { AddAction } from "./school-actions";
import { ActivityDecision } from "./school-activity";
import { IndicatorsButton, LabWeekButton } from "./school-forms";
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
      <HelpThread schoolId={schoolId} pillarNumber={number} />
    </div>
  );
}

export function SchoolLab({ schoolId }: P) {
  const { state, session, school } = useSchool(schoolId);
  const logs = state.labLogs.filter((l) => l.schoolId === schoolId).sort((a, b) => b.weekStartsOn.localeCompare(a.weekStartsOn));
  const sum = (key: "used" | "timetabled") => logs.reduce((n, l) => n + l[key], 0);
  const percent = Math.round((sum("used") / (sum("timetabled") || 1)) * 100);
  const target = approvedPlan(state, schoolId)?.targets.find((t) => t.key === "p3_lab_utilisation")?.agreedValue;
  return <div className="space-y-6"><PageHeader title="Lab use" description="Timetabled lab periods that were used, by week." actions={school.status === "active" && can(session.role, "lab.log") && <LabWeekButton schoolId={schoolId} />} />{logs.length > 0 && <StatRow items={[{ label: "Lab use this year", value: `${percent}%`, detail: `${sum("used")} of ${sum("timetabled")} periods`, tone: target && percent < target ? "danger" : undefined }, { label: "Target", value: target === undefined ? "Not set" : `${target}%`, detail: target === undefined ? "Set in the year plan" : percent >= target ? "Reached so far" : `${target - percent} points to go` }]} />}<Section title="Weekly record">{logs.length ? <BarList items={logs.map((l) => ({ label: `Week of ${formatDisplayDate(l.weekStartsOn)}`, value: (l.used / l.timetabled) * 100, note: `${l.used} of ${l.timetabled}` }))} /> : <Muted>No lab weeks recorded.</Muted>}</Section></div>;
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
      {activities.map((a) => (
        <Section key={a.id} title={a.title} description={PILLARS[a.pillarNumber - 1]?.name}>
          <p className="text-sm text-ink">{a.objective}</p>
          <p className="mt-1 text-sm text-ink-muted">{formatDisplayDate(a.plannedOn)}, {a.startTime}. {a.venue}. {state.users.find((u) => u.id === a.teacherId)?.fullName}. {a.sectionsCovered.join(", ") || "Teachers only"}.</p>
          {a.clashOverrideReason && <p className="mt-1 text-sm font-medium text-attention">On a blocked date: {a.clashOverrideReason}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-2"><ActivityDecision activity={a} /><Button asChild size="sm" variant="ghost"><Link href={`/school/${schoolId}/activities/${a.id}`}>See the full plan</Link></Button></div>
        </Section>
      ))}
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
