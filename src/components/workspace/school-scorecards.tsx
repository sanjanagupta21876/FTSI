"use client";

import * as React from "react";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { NoPermissionState } from "@/components/shared/states";
import { StatusLabel } from "@/components/shared/status-label";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { Table, Td } from "@/components/ui/table";
import { formatScoreValue, type ScorecardAreaKey } from "@/features/scorecards/calculations";
import { can } from "@/lib/auth/permissions";
import { PILLARS } from "@/lib/constants/pillars";
import { formatDisplayDate } from "@/lib/dates";
import { QUARTERS, QUARTER_LABELS, isQuarter, type Quarter } from "@/lib/programme-year";
import { SCORECARD_QUESTIONS } from "@/lib/workspace/reference";
import { AREA_DESCRIPTIONS, approvedPlan, behindPillars, canPrepareQuarter, currentQuarter, latestScorecard, liveSnapshot, quarterStarted, recommendations } from "@/lib/workspace/selectors";
import { ActionButton, ActionForm, BandLabel, BarList, Facts, Field, Muted, ReasonButton, Section, score } from "@/components/shared/kit";
import { useWorkspace } from "@/components/workspace/context";
import { HowArea, HowPillar, WeightNote } from "./how-calculated";
import { AddAction, RecoveryButton } from "./school-actions";
import { TrendLine } from "./trend";

type P = { schoolId: string };
const useSchool = (schoolId: string) => {
  const workspace = useWorkspace();
  return { ...workspace, school: workspace.state.schools.find((s) => s.id === schoolId)! };
};
export const PrintButton = () => <Button size="sm" variant="secondary" className="no-print" onClick={() => window.print()}>Print</Button>;

/** One figure as it is shown in the seven-area table. */
const figure = (value: number | null | undefined, unit: "%" | "count" | "points") => (value === null || value === undefined ? "Not enough data" : unit === "%" ? `${Math.round(value)}%` : formatScoreValue(value, unit));

export function SchoolScorecards({ schoolId }: P) {
  const { state, session, school } = useSchool(schoolId);
  const plan = approvedPlan(state, schoolId);
  const prepare = school.status === "active" && can(session.role, "scorecard.prepare");
  const now = currentQuarter(state, school);
  const quarters = QUARTERS.map((q) => {
    const card = latestScorecard(state, schoolId, q);
    const started = quarterStarted(school, q, state.today);
    return { q, card, started, data: card?.snapshot ?? (started ? liveSnapshot(state, schoolId, q) : null), frozen: !!card?.snapshot };
  });
  const latest = quarters.filter((r) => r.data).at(-1)?.data ?? liveSnapshot(state, schoolId, "q1");
  const status = (r: (typeof quarters)[number]) => (r.card ? <StatusLabel status={r.card.status} /> : !r.started ? "Not started" : canPrepareQuarter(school, r.q, state.today) ? (school.viewingYear ? "Not prepared" : "Ready to prepare") : "In progress");
  return (
    <div className="space-y-6">
      <PageHeader title="Scorecards" description="What changed this year, from accepted records only." actions={<><PrintButton />{prepare && plan && <IndicatorsButton schoolId={schoolId} />}</>} />
      <BehindPlan schoolId={schoolId} />
      <Section title="Overall progress by quarter"><TrendLine points={quarters.map((r) => ({ label: QUARTER_LABELS[r.q], value: r.data?.overall ?? null, note: r.frozen ? "Frozen figures" : r.started ? "Live, not yet prepared" : "Not started" }))} /><WeightNote weights={state.weights} /></Section>
      <Section title="Quarterly scorecards" flush>
        <Table caption="Quarterly scorecards" head={["Quarter", "Status", { label: "Overall", right: true }]}>
          {quarters.map((r) => <tr key={r.q}><Td>{r.started ? <Link className="font-medium text-primary hover:underline" href={`/school/${schoolId}/scorecards/${r.q}`}>{QUARTER_LABELS[r.q]}</Link> : QUARTER_LABELS[r.q]}</Td><Td>{status(r)}</Td><Td right>{r.started ? score(r.data?.overall) : ""}</Td></tr>)}
        </Table>
      </Section>
      <Section title="Seven areas by quarter" description={`Start, each quarter and the target for the year. ${QUARTER_LABELS[now]} is live until its scorecard is prepared.`} flush action={prepare && plan && !state.scorecards.some((s) => s.schoolId === schoolId && s.status === "released") && <StartFiguresButton schoolId={schoolId} />}>
        <Table caption="Seven areas by quarter" head={["Area", { label: "Start", right: true }, ...quarters.map((r) => ({ label: r.q.toUpperCase(), right: true })), { label: "Year target", right: true }]}>
          {latest.metrics.map((m) => (
            <tr key={m.areaKey}>
              <Td className="min-w-40 text-ink"><p className="font-medium">{m.label}</p><p className="text-xs text-ink-muted">{AREA_DESCRIPTIONS[m.areaKey]}</p></Td>
              <Td right>{latest.areas[m.areaKey].start === null ? "Not recorded" : figure(latest.areas[m.areaKey].start, m.unit)}</Td>
              {quarters.map((r) => {
                const metric = r.data?.metrics.find((x) => x.areaKey === m.areaKey);
                return <Td key={r.q} right className={metric?.value == null ? "text-xs" : "font-medium text-ink"}>{metric ? figure(metric.value, m.unit) : "Not started"}</Td>;
              })}
              <Td right>{latest.areas[m.areaKey].target === null ? "No target" : figure(latest.areas[m.areaKey].target, m.unit)}</Td>
            </tr>
          ))}
        </Table>
      </Section>
      <p className="text-sm text-ink-muted">Pillar levels from 1 to 4 are a separate measure. See them under <Link href={`/school/${schoolId}/year-end`} className="font-medium text-primary hover:underline">Year end</Link>.</p>
    </div>
  );
}

/** Pillars that fall behind, each with a way to agree a recovery plan. */
export function BehindPlan({ schoolId, only }: P & { only?: number }) {
  const { state, session, school } = useSchool(schoolId);
  const rows = behindPillars(state, schoolId).filter((b) => !only || b.pillarNumber === only);
  if (!rows.length || school.viewingYear) return null;
  const open = (n: number) => state.recoveryPlans.some((r) => r.schoolId === schoolId && r.pillarNumber === n && r.status === "open");
  return (
    <Section title="Behind plan">
      <ul className="divide-y divide-border">
        {rows.map((b) => (
          <li key={b.pillarNumber} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
            <div className="max-w-2xl text-sm"><p className="font-medium text-ink">{PILLARS[b.pillarNumber - 1]!.name}</p>{b.reasons.map((r) => <p key={r} className="text-ink-muted">{r}</p>)}</div>
            {open(b.pillarNumber) ? <Link href={`/school/${schoolId}/actions`} className="text-sm font-medium text-primary hover:underline">Recovery plan is open</Link> : school.status === "active" && can(session.role, "recovery.manage") && <RecoveryButton schoolId={schoolId} pillarNumber={b.pillarNumber} cause={b.reasons.join(" ")} label="Create 30-day recovery plan" />}
          </li>
        ))}
      </ul>
    </Section>
  );
}

export function SchoolScorecard({ schoolId, period }: P & { period: string }) {
  const { state, session, run, school } = useSchool(schoolId);
  const [version, setVersion] = React.useState<number | null>(null);
  if (!isQuarter(period) || !quarterStarted(school, period, state.today)) return <NoPermissionState message="This scorecard has not started." backHref={`/school/${schoolId}/scorecards`} backLabel="Back to scorecards" />;
  const latest = latestScorecard(state, schoolId, period);
  const versions = state.scorecards.filter((s) => s.schoolId === schoolId && s.period === period).sort((a, b) => b.version - a.version);
  const card = versions.find((v) => v.version === version) ?? latest;
  const isLatest = card === latest;
  const data = card?.snapshot ?? liveSnapshot(state, schoolId, period);
  const frozen = !!card?.snapshot;
  const active = school.status === "active";
  const advice = recommendations(state, schoolId, data.pillars);
  const strengths = data.pillars.filter((p) => p.band === "on_track");
  const status = card?.status ?? "draft";
  const sign = isLatest && active && card?.status === "ready" && can(session.role, "scorecard.sign") && (session.role === "principal" ? !card.principalSignedAt : !card.mentorSignedAt);
  const counts = state.indicators.some((i) => i.schoolId === schoolId && i.quarter === period);
  const mayPrepare = isLatest && active && status === "draft" && can(session.role, "scorecard.prepare");
  const plan = approvedPlan(state, schoolId);
  const ready = !!plan && counts && canPrepareQuarter(school, period, state.today);
  const missing = !plan ? "The year plan must be approved first." : !canPrepareQuarter(school, period, state.today) ? "This quarter can be prepared from its final week." : !counts ? "Confirm the counts, then prepare the scorecard." : "";
  return (
    <div className="space-y-6">
      <PageHeader
        title={`${QUARTER_LABELS[period]} scorecard`}
        description={`${school.name}, ${school.sessionLabel}. ${card?.snapshot ? `Version ${card.version}. Figures were frozen on ${formatDisplayDate(card.snapshot.capturedAt)}.` : "Live figures. They freeze when the Coordinator prepares the scorecard."}`}
        breadcrumbs={[{ label: "Scorecards", href: `/school/${schoolId}/scorecards` }, { label: period.toUpperCase() }]}
        actions={<>
          <StatusLabel status={status} />
          <PrintButton />
          {mayPrepare && (ready ? <ActionButton size="sm" onAction={() => run("prepareScorecard", { schoolId, period })}>Prepare scorecard</ActionButton> : !counts && plan && <IndicatorsButton schoolId={schoolId} quarter={period} primary />)}
          {isLatest && card?.status === "signed" && can(session.role, "scorecard.release") && <ActionButton size="sm" onAction={() => run("releaseScorecard", { id: card.id })}>Release</ActionButton>}
        </>}
      />
      {mayPrepare && missing && <p className="no-print rounded-md bg-surface-subtle px-4 py-3 text-sm text-ink">{missing}</p>}
      {card?.returnReason && <p className="rounded-md bg-attention-soft px-4 py-3 text-sm text-ink">Returned: {card.returnReason}</p>}
      {card?.correctionReason && <p className="rounded-md bg-surface-subtle px-4 py-3 text-sm text-ink">Version {card.version} corrects version {card.version - 1}: {card.correctionReason}</p>}
      {versions.length > 1 && <Field label="Version" className="no-print max-w-64"><Select value={card?.version} onChange={(e) => setVersion(Number(e.target.value))}>{versions.map((v) => <option key={v.id} value={v.version}>Version {v.version}, {v.status}</option>)}</Select></Field>}
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <Section title={`Overall: ${score(data.overall)}`} description="Average of the pillars that have data.">
          <BarList items={data.pillars.map((p) => ({ label: PILLARS[p.pillarNumber - 1]!.name, value: p.score, note: <BandLabel band={p.band} />, extra: <HowPillar schoolId={schoolId} name={PILLARS[p.pillarNumber - 1]!.name} progress={p} weights={data.weights} frozen={frozen} /> }))} />
          <div className="mt-4"><WeightNote weights={data.weights} /></div>
        </Section>
        <Section title="Seven performance areas" flush>
          <Table caption="Performance areas" head={["Area", { label: "Start", right: true }, { label: "Result", right: true }, { label: "Year target", right: true }]}>
            {data.metrics.map((m) => <tr key={m.areaKey}><Td className="text-ink"><p>{m.label}</p><HowArea schoolId={schoolId} metric={m} frozen={frozen} /></Td><Td right>{data.areas[m.areaKey].start === null ? "Not recorded" : figure(data.areas[m.areaKey].start, m.unit)}</Td><Td right className="font-medium text-ink">{m.displayValue}</Td><Td right>{data.areas[m.areaKey].target === null ? "No target" : figure(data.areas[m.areaKey].target, m.unit)}</Td></tr>)}
          </Table>
        </Section>
      </div>
      {!frozen && period === currentQuarter(state, school) && <BehindPlan schoolId={schoolId} />}
      <Section title="Strengths"><p className="text-sm">{strengths.map((p) => PILLARS[p.pillarNumber - 1]?.name).join(", ") || "No pillar is on track yet."}</p></Section>
      <Section title="Gaps and next steps">{advice.length ? <ul className="divide-y divide-border">{advice.map((r) => <li key={r.pillarNumber} className="flex flex-wrap items-center justify-between gap-3 py-3"><div className="max-w-2xl text-sm"><p className="font-medium text-ink">{PILLARS[r.pillarNumber - 1]?.name}: {r.gap}</p><p className="text-ink-muted">{r.action}</p></div><span className="no-print"><AddAction schoolId={schoolId} pillarNumber={r.pillarNumber} title={r.action} source="scorecard" /></span></li>)}</ul> : <Muted>{data.overall === null ? "Not enough data yet. Gaps appear when reports are accepted." : "All pillars with data are on track."}</Muted>}</Section>
      <Section title="Review and sign-off">
        {sign && card ? (
          <div className="space-y-4"><ActionForm submitLabel="Sign scorecard" draftKey={session.role === "principal" ? `scorecard:${card.id}` : undefined} onSubmit={(v) => run("signScorecard", { id: card.id, answers: Object.fromEntries(SCORECARD_QUESTIONS.map((q) => [q.key, v.text(q.key)])) })}>
            {session.role === "principal" ? SCORECARD_QUESTIONS.map((q) => <Field key={q.key} label={q.text}><Textarea name={q.key} defaultValue={card.answers[q.key]} /></Field>) : <Muted>Check the figures above. Your signature says that they match what you saw in the school.</Muted>}
          </ActionForm><div className="flex justify-end"><ReasonButton label="Return scorecard" title="Return this scorecard?" description="The frozen figures and any signature are cleared so the Coordinator can prepare it again." onSubmit={(reason) => run("returnScorecard", { id: card.id, reason })} /></div></div>
        ) : (
          <Facts items={[...SCORECARD_QUESTIONS.filter((q) => card?.answers[q.key]).map((q): [string, string | undefined] => [q.text, card?.answers[q.key]]), ["Principal", card?.principalSignedByName ? `${card.principalSignedByName}, ${formatDisplayDate(card.principalSignedAt)}` : "Not signed"], ["Mentor", card?.mentorSignedByName ? `${card.mentorSignedByName}, ${formatDisplayDate(card.mentorSignedAt)}` : "Not signed"], ["Released by", card?.releasedByName ? `${card.releasedByName}, ${formatDisplayDate(card.releasedAt)}` : "Not released"]]} />
        )}
      </Section>
    </div>
  );
}

/** Two counts that activity reports do not hold. The Coordinator confirms them once a quarter. */
export function IndicatorsButton({ schoolId, quarter, primary }: P & { quarter?: Quarter; primary?: boolean }) {
  const { state, run, school } = useSchool(schoolId);
  const period = quarter ?? currentQuarter(state, school);
  const known = state.indicators.filter((i) => i.schoolId === schoolId && i.quarter <= period).sort((a, b) => b.quarter.localeCompare(a.quarter))[0];
  return (
    <Modal title={`Confirm counts for ${QUARTER_LABELS[period]}`} description="Totals since April, from your certificates and project records. Activity reports do not hold them." trigger={<Button size="sm" variant={primary ? "default" : "secondary"} className="no-print">Confirm counts</Button>}>
      {(close) => (
        <ActionForm submitLabel="Confirm counts" onDone={close} onSubmit={(v) => run("confirmIndicators", { schoolId, quarter: period, certifiedTeachers: v.number("certified"), testedPrototypes: v.number("prototypes") })}>
          <Field label="Teachers certified" hint={`Of ${school.teacherCount} teachers.`}><Input type="number" inputMode="numeric" min={0} name="certified" defaultValue={known?.certifiedTeachers} /></Field>
          <Field label="Student prototypes tested"><Input type="number" inputMode="numeric" min={0} name="prototypes" defaultValue={known?.testedPrototypes} /></Field>
        </ActionForm>
      )}
    </Modal>
  );
}

const START_LABELS: Record<ScorecardAreaKey, string> = {
  teacher_competency: "Teachers with a certificate, %", student_learning: "Average quiz score, %", cyber_safety_awareness: "Classes with both cyber capsules, %",
  ai_in_teaching: "AI lessons in a quarter", innovation_projects: "Projects with a tested prototype", lab_utilisation: "Timetabled lab periods used, %", industry_engagement: "Visits and expert talks in a year",
};

function StartFiguresButton({ schoolId }: P) {
  const { state, run } = useWorkspace();
  const known = state.startFigures.find((s) => s.schoolId === schoolId)?.values ?? {};
  const areas = Object.keys(START_LABELS) as ScorecardAreaKey[];
  return (
    <Modal title="Where the school started" description="Before FTSI. Leave a box empty when you do not know. These stay fixed after the first scorecard is released." trigger={<Button size="sm" variant="secondary" className="no-print">Starting figures</Button>}>
      {(close) => (
        <ActionForm submitLabel="Save starting figures" onDone={close} onSubmit={(v) => run("saveStartFigures", { schoolId, values: Object.fromEntries(areas.flatMap((a) => (v.text(a).trim() ? [[a, Number(v.text(a))]] : []))) })}>
          {areas.map((a) => <Field key={a} label={START_LABELS[a]}><Input type="number" inputMode="decimal" min={0} name={a} defaultValue={known[a]} /></Field>)}
        </ActionForm>
      )}
    </Modal>
  );
}
