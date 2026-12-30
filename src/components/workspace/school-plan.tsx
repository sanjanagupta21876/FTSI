"use client";

import * as React from "react";
import Link from "next/link";
import { ActionButton, ActionForm, ConfirmButton, Field, Muted, ReasonButton, Section } from "@/components/shared/kit";
import { PageHeader } from "@/components/shared/page-header";
import { PillarMark } from "@/components/shared/pillar-mark";
import { StatusLabel } from "@/components/shared/status-label";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { Table, Td } from "@/components/ui/table";
import { Tabs } from "@/components/ui/tabs";
import { can } from "@/lib/auth/permissions";
import { PILLARS } from "@/lib/constants/pillars";
import { formatDisplayDate, parsePlainDate } from "@/lib/dates";
import type { CommandInput } from "@/lib/workspace/commands";
import { YEAR_STEPS, dateWarnings, sessionMonth, stepRecord, suggestedDate, type YearStep } from "@/lib/workspace/plan-steps";
import { approvedPlan, schoolAudit, schoolStaff, workingPlan } from "@/lib/workspace/selectors";
import type { AnnualPlanRecord, PlanStepRecord, SchoolRecord } from "@/lib/workspace/types";
import { PlanForm } from "./school-forms";
import { useWorkspace } from "./context";

const monthName = (date: string) => new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(parsePlainDate(date));
const stepTitle = (s: YearStep) => (s.times > 1 ? `${s.title}, ${["first", "second", "third", "fourth"][s.occurrence - 1]} time` : s.title);
const CHOICES = [["planned", "Plan it"], ["not_this_year", "Not this year"], ["open", "Decide later"]] as const;

function StepForm({ school, step, row, onDone }: { school: SchoolRecord; step: YearStep; row?: PlanStepRecord; onDone: () => void }) {
  const { state, run } = useWorkspace();
  const lead = school.pillarLeads.find((l) => l.pillarNumber === step.pillarNumber)?.userId;
  const [status, setStatus] = React.useState<(typeof CHOICES)[number][0]>(row?.status ?? "planned");
  const [on, setOn] = React.useState(row?.plannedOn ?? suggestedDate(state, school, step) ?? "");
  const [sections, setSections] = React.useState<string[]>(row?.sectionIds ?? []);
  const warnings = on ? dateWarnings(state, school, on, sections) : [];
  return (
    <ActionForm
      submitLabel="Save step"
      onDone={onDone}
      onSubmit={(v) => run("savePlanSteps", {
        schoolId: school.id,
        steps: [{ code: step.code, occurrence: step.occurrence, status, ...(status === "planned" ? { plannedOn: on, sectionIds: sections, teacherId: v.text("teacher") || undefined } : {}), ...(status === "not_this_year" ? { reason: v.text("reason") } : {}) }],
      })}
    >
      <fieldset>
        <legend className="sr-only">What to do with this step</legend>
        <div className="grid grid-cols-3 gap-2">
          {CHOICES.map(([value, label]) => (
            <label key={value} className="flex min-h-11 cursor-pointer items-center justify-center rounded-md border border-border-strong px-1 text-center text-sm font-medium text-ink has-checked:border-primary has-checked:bg-primary has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary">
              <input type="radio" name="status" value={value} checked={status === value} onChange={() => setStatus(value)} className="sr-only" />{label}
            </label>
          ))}
        </div>
      </fieldset>
      {status === "planned" && (
        <>
          <Field label="Date" hint={`FTSI suggests ${monthName(sessionMonth(school, step.from))}${step.to > step.from ? ` to ${monthName(sessionMonth(school, step.to))}` : ""}.`}>
            <Input type="date" min={school.sessionStartsOn} max={school.sessionEndsOn} value={on} onChange={(e) => setOn(e.target.value)} />
          </Field>
          <div role="status">{warnings.length > 0 && <ul className="space-y-1 rounded-md border border-attention/30 bg-attention-soft px-3 py-2 text-sm text-ink">{warnings.map((w) => <li key={w}>{w}</li>)}</ul>}</div>
          <Field label="Teacher in charge"><Select name="teacher" defaultValue={row ? row.teacherId ?? "" : lead ?? ""}><option value="">Decide later</option>{schoolStaff(state, school.id).map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}</Select></Field>
          {school.classSections.length > 0 && (
            <fieldset>
              <legend className="mb-1 text-sm font-medium text-ink">Classes <span className="font-normal text-ink-muted">(leave empty for a staff step)</span></legend>
              <div className="flex flex-wrap gap-2">
                {school.classSections.map((c) => (
                  <label key={c.id} className="flex min-h-11 min-w-14 cursor-pointer items-center justify-center rounded-md border border-border-strong px-3 text-sm text-ink has-checked:border-primary has-checked:bg-primary-soft has-checked:font-medium has-checked:text-primary has-focus-visible:outline-2 has-focus-visible:outline-primary sm:min-h-9">
                    <input type="checkbox" checked={sections.includes(c.id)} onChange={(e) => setSections(e.target.checked ? [...sections, c.id] : sections.filter((x) => x !== c.id))} className="sr-only" />{c.grade}{c.section}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
        </>
      )}
      {status === "not_this_year" && <Field label="Why not this year?"><Input name="reason" defaultValue={row?.reason} /></Field>}
      {status === "open" && <Muted>The step stays on the list until you plan it.</Muted>}
    </ActionForm>
  );
}

/** Opens the step's activity, or starts one with the details of the step filled in. */
export function StepActivity({ schoolId, step }: { schoolId: string; step: Pick<YearStep, "code" | "occurrence"> }) {
  const { state, session } = useWorkspace();
  const activity = state.activities.find((a) => a.schoolId === schoolId && a.stepCode === step.code && (a.stepOccurrence ?? 1) === step.occurrence && a.status !== "cancelled");
  const base = `/school/${schoolId}/activities`;
  if (activity) return <Button asChild size="sm" variant="ghost"><Link href={`${base}/${activity.id}`}>Open activity</Link></Button>;
  if (!approvedPlan(state, schoolId) || !can(session.role, "activity.create") || state.schools.find((s) => s.id === schoolId)?.status !== "active") return null;
  return <Button asChild size="sm" variant="secondary"><Link href={`${base}/new?step=${step.code}&time=${step.occurrence}`}>Start</Link></Button>;
}

function StepRow({ school, step, row, editable, approved }: { school: SchoolRecord; step: YearStep; row?: PlanStepRecord; editable: boolean; approved: boolean }) {
  const { state } = useWorkspace();
  const title = stepTitle(step);
  const teacher = state.users.find((u) => u.id === row?.teacherId)?.fullName;
  const classes = school.classSections.filter((c) => row?.sectionIds.includes(c.id)).map((c) => `${c.grade}${c.section}`).join(", ");
  const warnings = row?.plannedOn ? dateWarnings(state, school, row.plannedOn, row.sectionIds) : [];
  return (
    <li className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
      <div className="min-w-0 space-y-1">
        <p className="flex items-start gap-1.5 text-sm font-medium text-ink"><span className="mt-1"><PillarMark number={step.pillarNumber} iconOnly /></span><span>{title}<span className="sr-only">, Pillar {step.pillarNumber}</span></span></p>
        <p className="text-xs text-ink-muted">
          {row?.status === "planned" ? [formatDisplayDate(row.plannedOn), teacher ?? "Teacher not chosen", classes].filter(Boolean).join(". ") : row ? `Not this year. ${row.reason}` : `Not planned yet. ${step.output}`}
        </p>
        {warnings.map((w) => <p key={w} className="text-xs font-medium text-attention">{w}</p>)}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
      {row?.status === "planned" && <StepActivity schoolId={school.id} step={step} />}
      {editable && (
        <Modal title={title} description={`${PILLARS[step.pillarNumber - 1]?.name}. Result: ${step.output.toLowerCase()}.${approved ? " This opens a new version for the Principal to approve." : ""}`} trigger={<Button size="sm" variant={row ? "ghost" : "secondary"}>{row ? "Change" : "Plan"}<span className="sr-only"> {title}</span></Button>}>
          {(close) => <StepForm school={school} step={step} row={row} onDone={close} />}
        </Modal>
      )}
      </div>
    </li>
  );
}

/** Every step FTSI suggests for the rest of the year, on a free day and with the pillar lead in charge. */
function useReadySteps(school: SchoolRecord, plan?: AnnualPlanRecord): CommandInput<"savePlanSteps">["steps"] {
  const { state } = useWorkspace();
  // Steps that must finish first choose first, and no two share a day while there is room.
  const taken = new Set(plan?.steps.flatMap((s) => s.plannedOn ?? []));
  return YEAR_STEPS.filter((s) => !stepRecord(plan, s)).sort((a, b) => a.to - b.to || a.from - b.from).flatMap((s) => {
    const plannedOn = suggestedDate(state, school, s, taken);
    if (plannedOn) taken.add(plannedOn);
    const teacherId = school.pillarLeads.find((l) => l.pillarNumber === s.pillarNumber)?.userId;
    return plannedOn ? [{ code: s.code, occurrence: s.occurrence, status: "planned" as const, plannedOn, sectionIds: [], teacherId }] : [];
  });
}

function Year({ school, plan, editable }: { school: SchoolRecord; plan: AnnualPlanRecord; editable: boolean }) {
  const { state, run } = useWorkspace();
  const [pillar, setPillar] = React.useState(0);
  const ready = useReadySteps(school, plan);
  const rows = YEAR_STEPS.map((step) => ({ step, row: stepRecord(plan, step) })).filter(({ step }) => !pillar || step.pillarNumber === pillar);
  // An undecided step whose months have started belongs to this month.
  const now = Array.from({ length: 12 }, (_, i) => sessionMonth(school, i)).filter((m) => m <= state.today).length - 1;
  const months = Array.from({ length: 12 }, (_, i) => sessionMonth(school, i));
  const inMonth = (month: string, i: number) => rows
    .filter(({ step, row }) => (row?.plannedOn ? row.plannedOn.slice(0, 7) === month.slice(0, 7) : (row ? step.from : Math.max(step.from, now)) === i && (row || sessionMonth(school, step.to + 1) > state.today)))
    .sort((a, b) => (a.row?.plannedOn ?? "9").localeCompare(b.row?.plannedOn ?? "9"));
  const n = (status: string) => plan.steps.filter((s) => s.status === status).length;
  const undecided = YEAR_STEPS.length - plan.steps.length;
  const list = (items: typeof rows) => <ul className="divide-y divide-border">{items.map(({ step, row }) => <StepRow key={`${step.code}-${step.occurrence}`} school={school} step={step} row={row} editable={editable} approved={plan.status === "approved"} />)}</ul>;
  // A school that joins during the year meets the months still ahead first.
  const passed = rows.filter(({ step, row }) => !row && sessionMonth(school, step.to + 1) <= state.today);
  const ideas = state.planSuggestions.filter((s) => s.schoolId === school.id && s.status === "open");
  return (
    <div className="space-y-5">
      {ideas.length > 0 && (
        <Section title="Ideas to plan for" description="From the audit gaps and earlier activities.">
          <ul className="divide-y divide-border">
            {ideas.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                <div className="min-w-0"><p className="text-sm text-ink">{s.text}</p><PillarMark number={s.pillarNumber} className="text-xs text-ink-muted" /></div>
                {editable && <div className="flex gap-1"><ActionButton size="sm" variant="secondary" onAction={() => run("closeSuggestion", { id: s.id, used: true })}>Planned</ActionButton><ConfirmButton label="Remove" title="Remove this idea?" description={s.text} onConfirm={() => run("closeSuggestion", { id: s.id, used: false })} /></div>}
              </li>
            ))}
          </ul>
        </Section>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink"><span className="font-semibold">{n("planned")} planned</span>, {n("not_this_year")} not this year, {undecided} to decide</p>
        <Select aria-label="Show pillar" value={pillar} onChange={(e) => setPillar(Number(e.target.value))} className="w-auto"><option value={0}>All pillars</option>{PILLARS.map((p) => <option key={p.number} value={p.number}>{p.number}. {p.shortName}</option>)}</Select>
      </div>
      {editable && ready.length > 0 && plan.status === "draft" && <ActionButton variant="secondary" onAction={() => run("savePlanSteps", { schoolId: school.id, steps: ready })}>Plan the other {ready.length} on FTSI dates</ActionButton>}
      {months.map((month, i) => {
        const items = inMonth(month, i);
        return items.length > 0 && <Section key={month} title={monthName(month)}>{list(items)}</Section>;
      })}
      {passed.length > 0 && (
        <details className="rounded-lg border border-border bg-surface p-4 sm:p-5">
          <summary className="cursor-pointer text-sm font-semibold text-ink">{passed.length} steps whose months have passed</summary>
          <p className="mb-3 mt-1 text-xs text-ink-muted">Plan the ones the school still wants to do, such as the AI use policy.</p>
          {list(passed)}
        </details>
      )}
      <Muted>Keep Classes 10 and 12 light from December, when board exams come near.</Muted>
    </div>
  );
}

function Goals({ plan }: { plan: AnnualPlanRecord }) {
  return (
    <div className="space-y-5">
      <Section title="School goals">{plan.goals.length ? <ol className="list-decimal space-y-1 pl-5 text-sm">{plan.goals.map((g) => <li key={g}>{g}</li>)}</ol> : <Muted>No goals yet.</Muted>}</Section>
      <div className="grid gap-5 lg:grid-cols-2">
        {PILLARS.map((p) => (
          <Section key={p.number} title={p.name} description={plan.startsLaterPillars[p.number]} flush>
            <Table caption={`${p.name} targets`} head={["Target", { label: "Suggested", right: true }, { label: "Agreed", right: true }]}>
              {plan.targets.filter((t) => t.pillarNumber === p.number).map((t) => <tr key={t.id}><Td className="text-ink">{t.label}</Td><Td right>{t.suggestedValue}{t.unit === "%" ? "%" : ""}</Td><Td right className="font-medium text-ink">{t.agreedValue}{t.unit === "%" ? "%" : ""}</Td></tr>)}
            </Table>
          </Section>
        ))}
      </div>
    </div>
  );
}

function StartPlan({ school, editor }: { school: SchoolRecord; editor: boolean }) {
  const { state, run } = useWorkspace();
  const ready = useReadySteps(school);
  const audited = schoolAudit(state, school.id)?.status === "locked";
  return (
    <div className="max-w-4xl space-y-5">
      <PageHeader title="Year plan" />
      <Section title={audited ? "Start with the FTSI year" : "The year plan has not started"}>
        <Muted>{!audited ? "Planning starts when the Principal and the mentor have signed the readiness audit." : editor ? `FTSI has ${YEAR_STEPS.length} dates for the year. ${ready.length} of them are still ahead. We place each one on a free working day and you can move, add or drop any of them.` : "The Coordinator starts the plan."}</Muted>
        <div className="mt-4 flex flex-wrap gap-2">
          {!audited && <Button asChild variant="secondary"><Link href={`/school/${school.id}/audit`}>Open the readiness audit</Link></Button>}
          {audited && editor && ready.length > 0 && <ActionButton onAction={() => run("savePlanSteps", { schoolId: school.id, steps: ready })}>Start with these dates</ActionButton>}
          {audited && editor && <ActionButton variant={ready.length ? "ghost" : "default"} onAction={() => run("startPlan", { schoolId: school.id })}>Start empty</ActionButton>}
        </div>
      </Section>
    </div>
  );
}

export function SchoolPlan({ schoolId }: { schoolId: string }) {
  const { state, session, run } = useWorkspace();
  const school = state.schools.find((s) => s.id === schoolId)!;
  const editor = school.status === "active" && can(session.role, "plan.edit");
  const working = workingPlan(state, schoolId);
  const plans = state.annualPlans.filter((p) => p.schoolId === schoolId).sort((a, b) => b.version - a.version);
  const [picked, setPicked] = React.useState("");
  const plan = plans.find((p) => p.id === picked) ?? plans[0];
  if (!plan) return <StartPlan school={school} editor={editor} />;
  const inForce = approvedPlan(state, schoolId);
  // A change to the approved plan opens the next version, so it can start from here too.
  const editable = editor && (plan.status === "draft" || (plan.id === inForce?.id && !working));
  const submit = () => run("savePlan", { schoolId, goals: plan.goals, startsLater: plan.startsLaterPillars, targets: Object.fromEntries(plan.targets.map((t) => [t.key, t.agreedValue])), submit: true });
  return (
    <div className="max-w-5xl space-y-5">
      <PageHeader
        title="Year plan"
        description={`Version ${plan.version}. ${plan.decidedByName ? `Approved by ${plan.decidedByName} on ${formatDisplayDate(plan.decidedAt)}.` : plan.status === "draft" && inForce ? `Version ${inForce.version} stays in force until this one is approved.` : ""}`}
        actions={
          <>
            <StatusLabel status={plan.status} />
            {plan.status === "submitted" && can(session.role, "plan.decide") && <><ReasonButton label="Return" title="Return this plan?" onSubmit={(reason) => run("decidePlan", { id: plan.id, approve: false, reason })} /><ActionButton onAction={() => run("decidePlan", { id: plan.id, approve: true })}>Approve plan</ActionButton></>}
            {plan.status === "draft" && editor && <ActionButton onAction={submit}>Submit to Principal</ActionButton>}
          </>
        }
      />
      {plan.returnReason && plan.status === "draft" && <Section title="Returned by the Principal"><p className="text-sm">{plan.returnReason}</p></Section>}
      {plan.status === "draft" && editor && !plan.goals.length && <Muted>Before you submit, write one to three school goals under Goals and targets.</Muted>}
      {plans.length > 1 && <Select aria-label="Plan version" value={plan.id} onChange={(e) => setPicked(e.target.value)} className="sm:max-w-60">{plans.map((p) => <option key={p.id} value={p.id}>Version {p.version} ({p.status === "superseded" ? "replaced" : p.status})</option>)}</Select>}
      <Tabs
        key={plan.id}
        label="Year plan"
        items={[
          { value: "year", label: "Month by month", content: <Year school={school} plan={plan} editable={editable} /> },
          { value: "goals", label: "Goals and targets", content: plan.status === "draft" && editor ? <Section title={`Goals and targets of version ${plan.version}`}><PlanForm schoolId={schoolId} plan={plan} /></Section> : <Goals plan={plan} /> },
        ]}
      />
    </div>
  );
}
