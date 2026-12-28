"use client";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { PILLARS } from "@/lib/constants/pillars";
import { formatDisplayDate } from "@/lib/dates";
import type { DemoActivity, DemoEvidenceItem } from "@/lib/demo/types";
import { ActionForm, EvidenceLink, Facts, Field, ReasonButton } from "./kit";
import { useDemoSession } from "./shell";

export function ReportFacts({ activity }: { activity: DemoActivity }) {
  const r = activity.report;
  if (!r) return null;
  return (
    <div className="space-y-4">
      <Facts
        items={[
          ["Conducted on", formatDisplayDate(r.conductedOn)],
          ["Students attended", `${r.girls + r.boys} (${r.girls} girls, ${r.boys} boys)`],
          ["Teachers and guests", `${r.teachers} teachers, ${r.guests} guests`],
          ["School rating", `${r.rating} of 5`],
          ...(r.quizAverage !== undefined ? ([["Quiz average", `${r.quizAverage}% from ${r.quizRespondents} respondents`]] as Array<[string, string]>) : []),
          ["Report due", formatDisplayDate(r.dueOn)],
        ]}
      />
      <dl className="space-y-3 text-sm">
        {[["Outcome", r.outcomeText], [activity.type === "teacher_training" ? "What teachers learnt" : "What students learnt", r.whatStudentsLearnt], ["What to change next time", r.whatToChange]].map(([k, v]) => (
          <div key={k}><dt className="text-xs text-ink-muted">{k}</dt><dd className="mt-0.5 text-ink">{v || "Not recorded"}</dd></div>
        ))}
      </dl>
    </div>
  );
}

function Accept({ label, title, description, onSubmit }: { label: string; title: string; description: string; onSubmit: Parameters<typeof ReasonButton>[0]["onSubmit"] }) {
  return (
    <Modal title={title} description={description} trigger={<Button size="sm">{label}</Button>}>
      {(close) => (
        <ActionForm submitLabel={label} onDone={close} onSubmit={(v) => onSubmit(v.text("note"))}>
          <Field label="Feedback for the school (optional)"><Textarea name="note" /></Field>
        </ActionForm>
      )}
    </Modal>
  );
}

export function ReportDecision({ activity }: { activity: DemoActivity }) {
  const { run } = useDemoSession();
  return (
    <div className="flex flex-wrap gap-2">
      <ReasonButton label="Return report" title="Return this report?" description="The original due date still applies." onSubmit={(note) => run("reviewReport", { id: activity.id, accept: false, note })} />
      <Accept label="Accept report" title="Accept this report?" description="It will count towards the live scorecard." onSubmit={(note) => run("reviewReport", { id: activity.id, accept: true, note })} />
    </div>
  );
}

export function EvidenceDecision({ item }: { item: DemoEvidenceItem }) {
  const { run } = useDemoSession();
  return (
    <div className="flex flex-wrap gap-2">
      <ReasonButton label="Return evidence" title="Return this evidence?" onSubmit={(note) => run("reviewEvidence", { id: item.id, accept: false, note })} />
      <Accept label="Accept evidence" title="Accept this evidence?" description="Accept only if you have checked the record at its source." onSubmit={(note) => run("reviewEvidence", { id: item.id, accept: true, note })} />
    </div>
  );
}

export function EvidenceSource({ item }: { item: DemoEvidenceItem }) {
  return (
    <div className="space-y-0.5 text-xs text-ink-muted">
      {item.url ? <EvidenceLink url={item.url} /> : <span>Held at school</span>}
      <p>{formatDisplayDate(item.evidenceOn)}{item.hasStudentMedia ? ", parental consent confirmed" : ""}</p>
    </div>
  );
}

export function PillarTag({ number }: { number: number | null }) {
  return <span className="text-xs text-ink-muted">{number ? `Pillar ${number}: ${PILLARS[number - 1]?.name}` : "Whole school"}</span>;
}

