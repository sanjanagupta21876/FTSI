"use client";

import * as React from "react";
import Link from "next/link";
import { ActionButton, ActionForm, Facts, Field, Muted, ReasonButton, Section } from "@/components/shared/kit";
import { LEVEL_NOTE, LevelChart } from "@/components/shared/level-chart";
import { PageHeader } from "@/components/shared/page-header";
import { PillarMark } from "@/components/shared/pillar-mark";
import { StatusLabel } from "@/components/shared/status-label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { Tabs } from "@/components/ui/tabs";
import { can } from "@/lib/auth/permissions";
import { PILLARS, getAuditStage } from "@/lib/constants/pillars";
import { formatDisplayDate } from "@/lib/dates";
import { SURVEYS_APPROVED, SURVEY_SHEETS } from "@/lib/constants/surveys";
import { canStartMarchReview, schoolAudit } from "@/lib/workspace/selectors";
import type { AuditKind, AuditRecord } from "@/lib/workspace/types";
import { cn } from "@/lib/utils";
import { levelTotal } from "./programme";
import { AuditQuestion, AuditSummaryForm, LevelButton, StartAuditButton } from "./school-forms";
import { useWorkspace } from "@/components/workspace/context";

function Questions({ schoolId, audit, onFinish }: { schoolId: string; audit: AuditRecord; onFinish?: () => void }) {
  const { state } = useWorkspace();
  const answered = (n: number) => state.auditQuestions.filter((q) => q.pillarNumber === n && audit.answers.some((a) => a.questionId === q.id)).length;
  const [pillar, setPillar] = React.useState(() => PILLARS.find((p) => answered(p.number) < 3)?.number ?? 1);
  const heading = React.useRef<HTMLDivElement>(null);
  const total = state.auditQuestions.length;
  const go = (n: number) => {
    setPillar(n);
    heading.current?.scrollIntoView({ block: "start" });
  };
  return (
    <div ref={heading} className="scroll-mt-28 space-y-4">
      <div>
        <p className="mb-1.5 text-sm text-ink"><span className="font-semibold">{audit.answers.length} of {total}</span> questions answered</p>
        <div className="h-2 overflow-hidden rounded-full bg-surface-muted" aria-hidden><div className="h-full bg-primary" style={{ width: `${(audit.answers.length / total) * 100}%` }} /></div>
      </div>
      <nav aria-label="Pillars" className="grid grid-cols-6 gap-1.5 sm:max-w-md">
        {PILLARS.map((p) => (
          <button key={p.number} type="button" aria-current={p.number === pillar ? "step" : undefined} aria-label={`Pillar ${p.number}, ${p.name}, ${answered(p.number)} of 3 answered`} onClick={() => setPillar(p.number)} className={cn("min-h-11 rounded-md border text-sm font-medium", p.number === pillar ? "border-primary bg-primary text-white" : "border-border bg-surface text-ink hover:bg-surface-subtle")}>
            {p.number}{answered(p.number) === 3 && <span aria-hidden> ✓</span>}
          </button>
        ))}
      </nav>
      <section className="rounded-lg border border-border bg-surface p-4 sm:p-5">
        <h2 className="mb-4"><PillarMark number={pillar} className="text-base font-semibold" /></h2>
        <div className="divide-y divide-border">
          {state.auditQuestions.filter((q) => q.pillarNumber === pillar).map((q) => <AuditQuestion key={q.id} schoolId={schoolId} audit={audit} question={q} />)}
        </div>
        <div className="mt-5 flex justify-between gap-2 border-t border-border pt-4">
          <Button variant="ghost" disabled={pillar === 1} onClick={() => go(pillar - 1)}>Back</Button>
          {pillar < 6 ? <Button onClick={() => go(pillar + 1)}>Next pillar</Button> : onFinish && <Button onClick={onFinish}>See the summary</Button>}
        </div>
      </section>
    </div>
  );
}

function Summary({ schoolId, audit, editing }: { schoolId: string; audit: AuditRecord; editing: boolean }) {
  const { state, session } = useWorkspace();
  const complete = Object.keys(audit.pillarLevels).length === 6;
  const total = levelTotal(audit);
  const describe = (n: number, level: number) => state.pillarLevelDescriptions.find((l) => l.pillarNumber === n && l.level === level);
  return (
    <Section title={complete ? `${total} of 24: ${getAuditStage(total)}` : "Pillar levels so far"} description={`${LEVEL_NOTE} Visit on ${formatDisplayDate(audit.visitOn)}.`}>
      <ul className="divide-y divide-border">
        {PILLARS.map((p) => {
          const level = audit.pillarLevels[p.number]?.level;
          return (
            <li key={p.number} className="py-3 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                <PillarMark number={p.number} className="font-medium" />
                <span className="flex items-center gap-2 text-sm text-ink">{level ? `Level ${level}, ${describe(p.number, level)?.title}` : "Not complete"}{editing && level && session.role === "mentor" && <LevelButton schoolId={schoolId} pillarNumber={p.number} level={level} kind={audit.kind} />}</span>
              </div>
              {level && <p className="mt-0.5 text-xs text-ink-muted">{describe(p.number, level)?.description}</p>}
              <details className="mt-1">
                <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm font-medium text-primary sm:min-h-0">See answers<span className="sr-only"> for {p.name}</span></summary>
                <ul className="mt-2 space-y-2 text-sm">
                  {state.auditQuestions.filter((q) => q.pillarNumber === p.number).map((q) => { const x = audit.answers.find((a) => a.questionId === q.id); return <li key={q.id}><span className="text-ink-muted">{q.text}</span> <span className="font-medium capitalize text-ink">{x?.answer ?? "Not answered"}</span>{x?.note && <span className="block text-xs text-ink-muted">{x.note}</span>}</li>; })}
                </ul>
              </details>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

/** Offers each agreed gap to the year plan, under the pillar it belongs to. */
function Gaps({ schoolId, audit }: { schoolId: string; audit: AuditRecord }) {
  const { state, session, run } = useWorkspace();
  const mayAdd = audit.status === "locked" && can(session.role, "audit.edit") && state.schools.find((s) => s.id === schoolId)?.status === "active";
  if (!audit.gaps.length) return <Muted>No gaps are recorded.</Muted>;
  const weakest = Object.entries(audit.pillarLevels).sort((a, b) => a[1].level - b[1].level)[0]?.[0];
  return (
    <ol className="divide-y divide-border">
      {audit.gaps.map((gap, i) => {
        const pillar = audit.gapPillars?.[i] || 0;
        const added = state.planSuggestions.find((s) => s.schoolId === schoolId && s.text === gap);
        return (
          <li key={gap} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm first:pt-0 last:pb-0">
            <div className="min-w-0"><p className="text-ink">{i + 1}. {gap}</p>{(added || pillar > 0) && <PillarMark number={added?.pillarNumber ?? pillar} className="mt-1 text-xs" />}</div>
            {added ? <Badge variant="success">In the year plan ideas</Badge> : mayAdd && (
              <Modal title="Add to the year plan" description={gap} trigger={<Button size="sm" variant="secondary" className="no-print">Add to year plan<span className="sr-only">: {gap}</span></Button>}>
                {(close) => (
                  <ActionForm submitLabel="Add" onDone={close} onSubmit={(v) => run("addSuggestion", { schoolId, pillarNumber: v.number("pillar"), text: gap, source: "audit" })}>
                    <Field label="Pillar"><Select name="pillar" defaultValue={pillar || weakest}>{PILLARS.map((p) => <option key={p.number} value={p.number}>{p.number}. {p.name}</option>)}</Select></Field>
                  </ActionForm>
                )}
              </Modal>
            )}
          </li>
        );
      })}
    </ol>
  );
}

const KIND_LABEL: Record<AuditKind, string> = { baseline: "April audit", endline: "March review" };

export function SchoolAudit({ schoolId }: { schoolId: string }) {
  const { state } = useWorkspace();
  const school = state.schools.find((s) => s.id === schoolId)!;
  const march = schoolAudit(state, schoolId, "endline");
  if (!march && !canStartMarchReview(state, school)) return <OneAudit schoolId={schoolId} kind="baseline" />;
  return (
    <Tabs
      label="Audits"
      items={(["endline", "baseline"] as const).map((kind) => ({ value: kind, label: KIND_LABEL[kind], content: <OneAudit schoolId={schoolId} kind={kind} /> }))}
    />
  );
}

function OneAudit({ schoolId, kind }: { schoolId: string; kind: AuditKind }) {
  const { state, session, run } = useWorkspace();
  const school = state.schools.find((s) => s.id === schoolId)!;
  const audit = schoolAudit(state, schoolId, kind);
  const complete = !!audit && Object.keys(audit.pillarLevels).length === 6;
  const [showQuestions, setShowQuestions] = React.useState(!complete);
  const title = kind === "endline" ? "March review" : "Readiness audit";
  if (!audit)
    return (
      <div className="max-w-4xl space-y-5">
        <PageHeader title={title} description="Where the school stands on each pillar, agreed by the school and its mentor." actions={school.status === "active" && can(session.role, "audit.edit") && <StartAuditButton schoolId={schoolId} kind={kind} />} />
        <Section title={kind === "endline" ? "The March review has not started" : "The readiness audit has not started"}>
          <Muted>{school.status === "active" ? "The mentor and the Coordinator answer 18 questions together. Print the surveys first, so the totals are ready." : "It opens when FTSI activates the school."}</Muted>
          <p className="mt-3"><Link href={`/school/${schoolId}/audit/surveys`} className="text-sm font-medium text-primary underline">Print the surveys</Link></p>
        </Section>
      </div>
    );
  const editing = audit.status === "draft" && school.status === "active" && can(session.role, "audit.edit");
  const canSign = audit.status !== "locked" && complete && can(session.role, "audit.sign") && !(session.role === "mentor" ? audit.signedByMentorAt : audit.signedByPrincipalAt);
  const asking = editing && (showQuestions || !complete);
  return (
    <div className="max-w-4xl space-y-5">
      <PageHeader
        title={title}
        description={asking ? "Three questions for each pillar. Every answer saves by itself." : audit.status === "locked" ? "Agreed and signed by the Principal and the mentor. It can no longer change." : "The audit is agreed when the Principal and the mentor have both signed."}
        actions={
          <>
            <StatusLabel status={audit.status} />
            {audit.status === "locked" && <Button asChild size="sm"><Link href={`/school/${schoolId}/audit/result${kind === "endline" ? "?set=march" : ""}`}>One-page result</Link></Button>}
            {["verified", "principal_signed"].includes(audit.status) && can(session.role, "audit.sign") && <ReasonButton label="Return audit" title="Return this audit for correction?" description="Existing signatures are cleared." onSubmit={(reason) => run("returnAudit", { schoolId, kind, reason })} />}
            {!asking && editing && <Button variant="secondary" onClick={() => setShowQuestions(true)}>Change answers</Button>}
            {!asking && canSign && <ActionButton onAction={() => run("signAudit", { schoolId, kind })}>Sign audit</ActionButton>}
          </>
        }
      />
      {audit.returnReason && <Section title="Returned for correction"><p className="text-sm">{audit.returnReason}</p></Section>}
      {asking ? <Questions schoolId={schoolId} audit={audit} onFinish={complete ? () => setShowQuestions(false) : undefined} /> : <Summary schoolId={schoolId} audit={audit} editing={editing} />}
      {asking ? (
        <Muted>After the last question you choose the top gaps and enter the survey totals.</Muted>
      ) : editing ? (
        <Section title="Top gaps and surveys"><AuditSummaryForm key={`${audit.gaps.join()}|${audit.surveys.length}`} schoolId={schoolId} audit={audit} /></Section>
      ) : (
        <Section title="Top gaps"><Gaps schoolId={schoolId} audit={audit} /></Section>
      )}
    </div>
  );
}

/** One A4 page with the agreed result, for the notice board, the management and the file. */
export function AuditResult({ schoolId, kind }: { schoolId: string; kind: AuditKind }) {
  const { state } = useWorkspace();
  const school = state.schools.find((s) => s.id === schoolId)!;
  const audit = schoolAudit(state, schoolId, kind);
  const back = `/school/${schoolId}/audit`;
  if (audit?.status !== "locked") return <><PageHeader title="Audit result" breadcrumbs={[{ label: "Audit", href: back }, { label: "Result" }]} /><Muted>The result appears when the Principal and the mentor have both signed.</Muted></>;
  const total = levelTotal(audit);
  const label = kind === "endline" ? "March" : "April";
  const april = schoolAudit(state, schoolId);
  const levels = (a: AuditRecord) => PILLARS.map((p) => a.pillarLevels[p.number]?.level ?? 1);
  const sets = [...(kind === "endline" && april ? [{ label: "April", levels: levels(april) }] : []), { label, levels: levels(audit) }];
  return (
    <div className="print-page max-w-3xl space-y-5">
      <PageHeader title={`${kind === "endline" ? "March review" : "Readiness audit"} result`} description={`${school.name}, ${school.city}. Session ${school.sessionLabel}. Visit on ${formatDisplayDate(audit.visitOn)}.`} actions={<span className="no-print flex gap-2"><Button asChild variant="secondary" size="sm"><Link href={back}>Back to the audit</Link></Button><Button size="sm" onClick={() => window.print()}>Print</Button></span>} />
      <Section title={`${total} out of 24: ${getAuditStage(total)}`} description={LEVEL_NOTE}><LevelChart sets={sets} /></Section>
      <Section title="Top gaps"><ol className="list-decimal space-y-1 pl-5 text-sm">{audit.gaps.map((g) => <li key={g}>{g}</li>)}</ol></Section>
      <Section title="Agreed by">
        <Facts items={[["Principal", `${audit.signedByPrincipalName}, ${formatDisplayDate(audit.signedByPrincipalAt)}`], ["FTSI Mentor", `${audit.signedByMentorName}, ${formatDisplayDate(audit.signedByMentorAt)}`]]} />
      </Section>
    </div>
  );
}

/** Paper surveys. Nothing about one person is entered here: only the number of replies and the total points. */
export function AuditSurveys({ schoolId }: { schoolId: string }) {
  const { state } = useWorkspace();
  const school = state.schools.find((s) => s.id === schoolId)!;
  return (
    <div className="max-w-3xl space-y-6">
      <div className="no-print"><PageHeader title="Print the surveys" description="Print, collect without names, add up the points, then enter the totals in the audit." actions={<span className="no-print flex gap-2"><Button asChild variant="secondary" size="sm"><Link href={`/school/${schoolId}/audit`}>Back to the audit</Link></Button><Button size="sm" onClick={() => window.print()}>Print</Button></span>} /></div>
      {SURVEY_SHEETS.map((sheet) => (
        <article key={sheet.key} className="print-sheet rounded-lg border border-border bg-surface p-5 sm:p-7">
          <header className="border-b border-border pb-3">
            <h2 className="text-lg font-semibold text-ink">{sheet.title}{!SURVEYS_APPROVED && <span className="ml-2 text-sm font-medium text-attention">Draft, not yet approved by FTSI</span>}</h2>
            <p className="text-sm text-ink-muted">{school.name}. For {sheet.who.toLowerCase()}. Do not write your name, class or roll number.</p>
          </header>
          {sheet.parts.map((part) => (
            <table key={part.key} className="mt-4 w-full text-sm">
              <caption className="mb-2 text-left font-semibold text-ink">{part.title}</caption>
              <thead><tr className="text-xs text-ink-muted"><th scope="col" className="pb-1 text-left font-medium">Tick one box in each row</th>{["Yes", "Partly", "No"].map((h) => <th key={h} scope="col" className="w-12 pb-1 font-medium">{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-border">
                {part.statements.map((text, i) => <tr key={text}><th scope="row" className="py-2 pr-3 text-left font-normal text-ink">{i + 1}. {text}</th>{[0, 1, 2].map((n) => <td key={n} className="text-center"><span aria-hidden className="inline-block h-4 w-4 rounded-sm border border-ink-subtle" /></td>)}</tr>)}
              </tbody>
            </table>
          ))}
          <p className="mt-4 text-xs text-ink-muted">For the Coordinator: Yes 2 points, Partly 1, No 0. Add up each part separately for all sheets. Then keep or destroy the sheets at school.</p>
        </article>
      ))}
    </div>
  );
}
