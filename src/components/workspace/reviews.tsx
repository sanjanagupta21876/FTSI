"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { isInternalRole } from "@/lib/constants/roles";
import { formatDisplayDate } from "@/lib/dates";
import type { ActivityRecord, EvidenceItemRecord } from "@/lib/workspace/types";
import { ActionForm, ConfirmButton, EvidenceLink, Facts, Field, ReasonButton } from "@/components/shared/kit";
import { useWorkspace } from "@/components/workspace/context";

export function ReportFacts({ activity }: { activity: ActivityRecord }) {
  const r = activity.report;
  if (!r) return null;
  return (
    <div className="space-y-4">
      <Facts
        items={[
          ["Conducted on", formatDisplayDate(r.conductedOn)],
          ["Students attended", `${r.girls + r.boys} (${r.girls} girls, ${r.boys} boys)`],
          ["Teachers and guests", `${r.teachers} ${r.teachers === 1 ? "teacher" : "teachers"}, ${r.guests} ${r.guests === 1 ? "guest" : "guests"}`],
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
      {r.photoLinks.length > 0 && <div className="flex flex-wrap gap-4 text-sm">{r.photoLinks.map((url) => <EvidenceLink key={url} url={url} />)}<span className="text-xs text-ink-muted">Parental consent confirmed</span></div>}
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

export function ReportDecision({ activity }: { activity: ActivityRecord }) {
  const { run } = useWorkspace();
  return (
    <div className="flex flex-wrap gap-2">
      <ReasonButton label="Return report" title="Return this report?" description="The original due date still applies." onSubmit={(note) => run("reviewReport", { id: activity.id, accept: false, note })} />
      <Accept label="Accept report" title="Accept this report?" description="It will count towards the live scorecard." onSubmit={(note) => run("reviewReport", { id: activity.id, accept: true, note })} />
    </div>
  );
}

export function EvidenceDecision({ item }: { item: EvidenceItemRecord }) {
  const { run } = useWorkspace();
  return (
    <div className="flex flex-wrap gap-2">
      <ReasonButton label="Return evidence" title="Return this evidence?" onSubmit={(note) => run("reviewEvidence", { id: item.id, accept: false, note })} />
      <Accept label="Accept evidence" title="Accept this evidence?" description="Accept only if you have checked the record at its source." onSubmit={(note) => run("reviewEvidence", { id: item.id, accept: true, note })} />
    </div>
  );
}

export function EvidenceSource({ item }: { item: EvidenceItemRecord }) {
  const { state, session, run } = useWorkspace();
  const report = state.schools.find((s) => s.id === item.schoolId)?.status === "active" && (session.role === "mentor" || !isInternalRole(session.role));
  return (
    <div className="space-y-0.5 text-xs text-ink-muted">
      {item.url ? <span className="flex flex-wrap items-center gap-x-3"><EvidenceLink url={item.url} />{item.linkBrokenAt ? <Badge variant="danger">Link does not open</Badge> : report && <ConfirmButton label="Report a broken link" title="Report a broken link?" description="Use this when the link does not open for you. The Coordinator replaces it." confirmLabel="Report" onConfirm={() => run("reportBrokenLink", { id: item.id })} />}</span> : <span>Held at school</span>}
      <p>{formatDisplayDate(item.evidenceOn)}{item.hasStudentMedia ? ", parental consent confirmed" : ""}</p>
    </div>
  );
}
