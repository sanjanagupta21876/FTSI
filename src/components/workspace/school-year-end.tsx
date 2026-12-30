"use client";

import Link from "next/link";
import { CheckCircle2, Circle } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusLabel } from "@/components/shared/status-label";
import { LEVEL_NOTE, LevelChart } from "@/components/shared/level-chart";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Table, Td } from "@/components/ui/table";
import { can } from "@/lib/auth/permissions";
import { PILLARS, getAuditStage } from "@/lib/constants/pillars";
import { addPlainDays, formatDisplayDate } from "@/lib/dates";
import { QUARTERS, QUARTER_LABELS } from "@/lib/programme-year";
import { SCORECARD_QUESTIONS } from "@/lib/workspace/reference";
import { openYear } from "@/lib/workspace/live/year";
import { acceptedActivities, agreedLevels, canStartNextYear, currentProgress, evidenceStatus, evidenceSummary, latestScorecard, schoolAudit } from "@/lib/workspace/selectors";
import { ActionForm, EvidenceLink, Facts, Field, Muted, Section, StatRow } from "@/components/shared/kit";
import { useWorkspace } from "@/components/workspace/context";
import { PrintButton } from "./school-scorecards";

type P = { schoolId: string };
const useYear = (schoolId: string) => {
  const workspace = useWorkspace();
  const { state } = workspace;
  const school = state.schools.find((s) => s.id === schoolId)!;
  const released = state.scorecards.filter((s) => s.schoolId === schoolId && s.status === "released").sort((a, b) => b.period.localeCompare(a.period) || b.version - a.version)[0];
  return { ...workspace, school, released, evidence: evidenceSummary(state, schoolId), levels: agreedLevels(state, schoolId), base: `/school/${schoolId}` };
};
const total = (levels: number[]) => levels.reduce((a, b) => a + b, 0);

function Levels({ schoolId }: P) {
  const { levels } = useYear(schoolId);
  return (
    <Section title="Pillar levels, April and March" description={LEVEL_NOTE}>
      {levels.length ? <div className="space-y-3"><LevelChart sets={levels} /><p className="text-sm text-ink">{levels.map((l) => `${l.label}: ${total(l.levels)} of 24, ${getAuditStage(total(l.levels))}`).join(". ")}.{levels.length === 1 && " March levels appear when the March review is agreed."}</p></div> : <Muted>Levels appear when the April audit is agreed.</Muted>}
    </Section>
  );
}

export function SchoolYearEnd({ schoolId }: P) {
  const { state, session, run, school, evidence, base, isDemo } = useYear(schoolId);
  const march = schoolAudit(state, schoolId, "endline")?.status === "locked";
  const cards = QUARTERS.filter((q) => latestScorecard(state, schoolId, q)?.status === "released").length;
  const drafts = state.scorecards.some((s) => s.schoolId === schoolId && s.status !== "released" && latestScorecard(state, schoolId, s.period)?.id === s.id);
  const q4 = latestScorecard(state, schoolId, "q4")?.status === "released";
  const goals = school.nextGoals ?? [];
  const steps = [
    { title: "Agree the March review", detail: march ? "Agreed by the Principal and the mentor." : "It opens on 1 March, in the last month of the session.", done: march, href: `${base}/audit` },
    { title: "Release the scorecards", detail: `${cards} of 4 quarters released.${drafts ? " One is still open." : ""}`, done: q4 && !drafts, href: `${base}/scorecards` },
    { title: "Complete the evidence checklist", detail: `${evidence.accepted} of ${evidence.total} items accepted.`, done: evidence.accepted === evidence.total, href: `${base}/evidence` },
    { title: "Write next year's goals", detail: goals.length ? `${goals.length} written.` : "One to three goals.", done: goals.length > 0, href: "#goals" },
  ];
  const needed = [march, q4 && !drafts, goals.length > 0].every(Boolean);
  const open = canStartNextYear(school, state.today);
  const active = school.status === "active";
  const edit = active && can(session.role, "year.goals");
  const start = active && can(session.role, "year.start");
  const next = `${Number(school.sessionStartsOn.slice(0, 4)) + 1}–${String(Number(school.sessionStartsOn.slice(0, 4)) + 2).slice(2)}`;
  const older = (school.years ?? []).filter((y) => !y.isOpen);
  return (
    <div className="space-y-6">
      <PageHeader title="Year end" description={`Close ${school.sessionLabel} with proof, then start ${next}.`} />
      <Section title="Steps">
        <ol className="divide-y divide-border">
          {steps.map((s) => (
            <li key={s.title} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
              {s.done ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" aria-label="Done" /> : <Circle className="mt-0.5 h-5 w-5 shrink-0 text-ink-subtle" aria-label="Not done" />}
              <div className="min-w-0 text-sm"><Link href={s.href} className="font-medium text-ink hover:text-primary hover:underline">{s.title}</Link><p className="text-ink-muted">{s.detail}</p></div>
            </li>
          ))}
        </ol>
        {start && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <p className="text-sm text-ink-muted">{!open ? `${next} can start from ${formatDisplayDate(addPlainDays(school.sessionEndsOn, -7))}.` : needed ? "Everything needed is done." : session.role === "ops" ? "Some work is open. FTSI can still start the year with a reason." : "Finish the review, the scorecards and the goals first."}</p>
            {open && (needed || session.role === "ops") && (
              <Modal title={`Start ${next}?`} description={`${school.sessionLabel} closes and becomes read-only. This cannot be undone. Classes, pillar leads and clubs are copied, so you can check and correct them.`} trigger={<Button>Start next year</Button>}>
                {(close) => <ActionForm submitLabel={`Start ${next}`} onDone={close} onSubmit={(v) => run("startNextYear", { schoolId, reason: v.text("reason") })}>{!needed && <Field label="Why start with work open?"><Textarea name="reason" /></Field>}</ActionForm>}
              </Modal>
            )}
          </div>
        )}
      </Section>
      <Section title="Pages to print" description="A4 pages for your file or your visitors.">
        <ul className="grid gap-2 sm:grid-cols-2">
          {[["Impact summary, one page", `${base}/year-end/impact`], ["Evidence index", `${base}/year-end/evidence`], ["Audit result", `${base}/audit/result${march ? "?set=march" : ""}`], ["Latest scorecard", `${base}/scorecards`]].map(([label, href]) => <li key={label}><Button asChild variant="secondary" className="w-full justify-start"><Link href={href!}>{label}</Link></Button></li>)}
        </ul>
      </Section>
      <Levels schoolId={schoolId} />
      <div id="goals" className="scroll-mt-32">
        <Section title={`Goals for ${next}`} description="The new year plan starts from these.">
          {edit ? <ActionForm key={goals.join("|")} submitLabel="Save goals" onSubmit={(v) => run("saveNextGoals", { schoolId, goals: v.all("goal") })}><div className="space-y-2">{[0, 1, 2].map((i) => <Input key={i} name="goal" aria-label={`Goal ${i + 1}`} placeholder={`Goal ${i + 1}`} maxLength={200} defaultValue={goals[i]} />)}</div></ActionForm> : goals.length ? <ol className="list-decimal space-y-1 pl-5 text-sm">{goals.map((g) => <li key={g}>{g}</li>)}</ol> : <Muted>No goals yet.</Muted>}
        </Section>
      </div>
      {!isDemo && older.length > 0 && <Section title="Earlier years" description="Closed years can be read, not changed."><ul className="space-y-2">{older.map((y) => <li key={y.id}><form action={openYear.bind(null, schoolId, y.id)}><Button type="submit" variant="secondary" size="sm">Open {y.label}</Button></form></li>)}</ul></Section>}
    </div>
  );
}

/** One page: what changed this year, from the latest released scorecard. */
export function ImpactSummary({ schoolId }: P) {
  const { state, school, released, evidence, levels } = useYear(schoolId);
  const data = released?.snapshot ?? currentProgress(state, schoolId);
  const accepted = acceptedActivities(state, schoolId);
  const sum = (key: "girls" | "boys" | "teachers" | "guests") => accepted.reduce((n, a) => n + a.report[key], 0);
  const number = (n: number) => (accepted.length ? n.toLocaleString("en-IN") : "Not enough data");
  return (
    <div className="print-page print-compact max-w-3xl space-y-4">
      <PageHeader title="Impact summary" description={`${school.name}, ${school.city}. Session ${school.sessionLabel}. ${released ? `From the released ${QUARTER_LABELS[released.period]} scorecard.` : "Live figures. No scorecard has been released yet."}`} breadcrumbs={[{ label: "Year end", href: `/school/${schoolId}/year-end` }, { label: "Impact summary" }]} actions={<PrintButton />} />
      <StatRow items={[{ label: "Activities accepted", value: String(accepted.length) }, { label: "Student attendances", value: number(sum("girls") + sum("boys")), detail: accepted.length ? `Girls ${sum("girls")}, boys ${sum("boys")}` : undefined }, { label: "Teacher attendances", value: number(sum("teachers")) }, { label: "Evidence accepted", value: `${evidence.accepted} of ${evidence.total}` }]} />
      <Section title="Seven areas" flush>
        <Table caption="Seven areas, start and now" head={["Area", { label: "Start", right: true }, { label: "Now", right: true }, { label: "Year target", right: true }]}>
          {data.metrics.map((m) => {
            const { start, target } = data.areas[m.areaKey];
            const unit = m.unit === "%" ? "%" : "";
            return <tr key={m.areaKey}><Td className="text-ink">{m.label}</Td><Td right>{start === null ? "Not recorded" : `${start}${unit}`}</Td><Td right className="font-medium text-ink">{m.displayValue}</Td><Td right>{target === null ? "No target" : `${target}${unit}`}</Td></tr>;
          })}
        </Table>
      </Section>
      <Section title="Pillar levels, 1 to 4" description={LEVEL_NOTE} flush>
        {levels.length ? <Table caption="Pillar levels" head={["Pillar", ...levels.map((l) => ({ label: l.label, right: true }))]}>{PILLARS.map((p, i) => <tr key={p.number}><Td className="text-ink">{p.name}</Td>{levels.map((l) => <Td key={l.label} right>{l.levels[i]}</Td>)}</tr>)}</Table> : <div className="px-5 pb-5"><Muted>Not agreed yet.</Muted></div>}
      </Section>
      {released && <Section title="In the Principal's words"><Facts items={SCORECARD_QUESTIONS.slice(0, 2).map((q): [string, string] => [q.text, released.answers[q.key] ?? ""])} /></Section>}
      {!!school.nextGoals?.length && <Section title="Goals for next year"><ol className="list-decimal space-y-1 pl-5 text-sm">{school.nextGoals.map((g) => <li key={g}>{g}</li>)}</ol></Section>}
      <p className="text-xs text-ink-muted">A student who joined three activities counts as three attendances. All numbers come from reports that the FTSI mentor accepted.</p>
    </div>
  );
}

/** Every item of the checklist with its place, for a file or a visitor. */
export function EvidenceIndex({ schoolId }: P) {
  const { state, school, evidence } = useYear(schoolId);
  return (
    <div className="print-page max-w-3xl space-y-4">
      <PageHeader title="Evidence index" description={`${school.name}. Session ${school.sessionLabel}. ${evidence.accepted} of ${evidence.total} items accepted.`} breadcrumbs={[{ label: "Year end", href: `/school/${schoolId}/year-end` }, { label: "Evidence index" }]} actions={<PrintButton />} />
      <p className="rounded-md bg-surface-subtle px-4 py-3 text-sm text-ink">Each link opens only for people the school has allowed. Printing or sharing this page does not give anyone access.</p>
      {[...PILLARS.map((p) => p.number as number | null), null].map((pillar) => (
        <Section key={pillar ?? "school"} title={pillar ? PILLARS[pillar - 1]!.name : "Whole school"} flush>
          <Table caption="Evidence" head={["Item", "Status", "Where it is"]}>
            {state.evidenceRequirements.filter((r) => r.pillarNumber === pillar).map((r) => {
              const status = evidenceStatus(state, schoolId, r.id);
              const item = state.evidenceItems.find((e) => e.schoolId === schoolId && e.requirementId === r.id && e.status === status);
              return <tr key={r.id}><Td className="text-ink">{r.label}</Td><Td><StatusLabel status={status} /></Td><Td>{!item ? "Not added" : item.url ? <><EvidenceLink url={item.url} /><p className="hidden break-all text-xs print:block">{item.url}</p></> : "Kept at school"}</Td></tr>;
            })}
          </Table>
        </Section>
      ))}
    </div>
  );
}
