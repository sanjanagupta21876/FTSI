"use client";

import * as React from "react";
import { ActionButton, Muted, ReasonButton, Section } from "@/components/shared/kit";
import { LEVEL_NOTE } from "@/components/shared/level-chart";
import { PageHeader } from "@/components/shared/page-header";
import { PillarMark } from "@/components/shared/pillar-mark";
import { StatusLabel } from "@/components/shared/status-label";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { PILLARS, getAuditStage } from "@/lib/constants/pillars";
import { formatDisplayDate } from "@/lib/dates";
import { PILLAR_LEVELS } from "@/lib/workspace/reference";
import { schoolAudit } from "@/lib/workspace/selectors";
import type { AuditRecord } from "@/lib/workspace/types";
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
  const describe = (n: number, level: number) => PILLAR_LEVELS.find((l) => l.pillarNumber === n && l.level === level);
  return (
    <Section title={complete ? `${total} of 24: ${getAuditStage(total)}` : "Pillar levels so far"} description={`${LEVEL_NOTE} Baseline visit ${formatDisplayDate(audit.visitOn)}.`}>
      <ul className="divide-y divide-border">
        {PILLARS.map((p) => {
          const level = audit.pillarLevels[p.number]?.level;
          return (
            <li key={p.number} className="py-3 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                <PillarMark number={p.number} className="font-medium" />
                <span className="flex items-center gap-2 text-sm text-ink">{level ? `Level ${level}, ${describe(p.number, level)?.title}` : "Not complete"}{editing && level && session.role === "mentor" && <LevelButton schoolId={schoolId} pillarNumber={p.number} level={level} />}</span>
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

export function SchoolAudit({ schoolId }: { schoolId: string }) {
  const { state, session, run } = useWorkspace();
  const school = state.schools.find((s) => s.id === schoolId)!;
  const audit = schoolAudit(state, schoolId);
  const complete = !!audit && Object.keys(audit.pillarLevels).length === 6;
  const [showQuestions, setShowQuestions] = React.useState(!complete);
  if (!audit) return <><PageHeader title="Readiness audit" actions={school.status === "active" && can(session.role, "audit.edit") && <StartAuditButton schoolId={schoolId} />} /><Muted>The readiness audit has not started.</Muted></>;
  const editing = audit.status === "draft" && school.status === "active" && can(session.role, "audit.edit");
  const canSign = audit.status !== "locked" && complete && can(session.role, "audit.sign") && !(session.role === "mentor" ? audit.signedByMentorAt : audit.signedByPrincipalAt);
  const asking = editing && (showQuestions || !complete);
  return (
    <div className="max-w-4xl space-y-5">
      <PageHeader
        title="Readiness audit"
        description={asking ? "Three questions for each pillar. Every answer saves by itself." : "The audit is agreed when the Principal and the mentor have both signed."}
        actions={
          <>
            <StatusLabel status={audit.status} />
            {["verified", "principal_signed"].includes(audit.status) && can(session.role, "audit.sign") && <ReasonButton label="Return audit" title="Return this audit for correction?" description="Existing signatures are cleared." onSubmit={(reason) => run("returnAudit", { schoolId, reason })} />}
            {!asking && editing && <Button variant="secondary" onClick={() => setShowQuestions(true)}>Change answers</Button>}
            {!asking && canSign && <ActionButton onAction={() => run("signAudit", { schoolId })}>Sign audit</ActionButton>}
          </>
        }
      />
      {audit.returnReason && <Section title="Returned for correction"><p className="text-sm">{audit.returnReason}</p></Section>}
      {asking ? <Questions schoolId={schoolId} audit={audit} onFinish={complete ? () => setShowQuestions(false) : undefined} /> : <Summary schoolId={schoolId} audit={audit} editing={editing} />}
      {editing ? (
        <Section title="Top gaps and surveys"><AuditSummaryForm schoolId={schoolId} audit={audit} /></Section>
      ) : (
        <Section title="Top gaps">{audit.gaps.length ? <ul className="list-disc space-y-1 pl-5 text-sm">{audit.gaps.map((g) => <li key={g}>{g}</li>)}</ul> : <Muted>No gaps are recorded.</Muted>}</Section>
      )}
    </div>
  );
}
