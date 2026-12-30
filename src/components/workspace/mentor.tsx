"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { PillarMark } from "@/components/shared/pillar-mark";
import { StatusLabel } from "@/components/shared/status-label";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Table, Td } from "@/components/ui/table";
import { Tabs } from "@/components/ui/tabs";
import { PILLARS } from "@/lib/constants/pillars";
import { addPlainDays, formatDisplayDate } from "@/lib/dates";
import { behindPillars, currentProgress, currentStageName, recommendations, schoolAudit, schoolWorkload, supportNeed, visibleSchools } from "@/lib/workspace/selectors";
import { ActionForm, BandLabel, BarList, Field, Muted, Section, StatRow, score } from "@/components/shared/kit";
import { EvidenceDecision, EvidenceSource, ReportDecision, ReportFacts } from "./reviews";
import { ActionTable, CheckInList, RecoveryList, VisitList } from "./school-actions";
import { useToday, useWorkspace } from "@/components/workspace/context";

/** A check-in is due seven days after the previous one. */
export function useMentorSchools() {
  const today = useToday();
  const demo = useWorkspace();
  const { state, session } = demo;
  const rows = visibleSchools(state, session)
    .map((school) => {
      const last = state.checkIns.filter((c) => c.schoolId === school.id).map((c) => c.heldOn).sort().at(-1);
      const audit = schoolAudit(state, school.id);
      return {
        school, audit, last,
        checkInDue: last ? addPlainDays(last, 7) : today,
        workload: schoolWorkload(state, school.id),
        progress: currentProgress(state, school.id),
        behind: behindPillars(state, school.id),
        visit: state.visits.find((v) => v.schoolId === school.id && v.month === `${today.slice(0, 7)}-01`),
        need: supportNeed(state, school.id),
      };
    })
    .sort((a, b) => b.need - a.need);
  return { ...demo, rows };
}

export function MentorReviews() {
  const { state, rows } = useMentorSchools();
  const ids = new Set(rows.map((r) => r.school.id));
  const name = (id: string) => state.schools.find((s) => s.id === id)?.name;
  const reports = state.activities.filter((a) => ids.has(a.schoolId) && a.status === "report_submitted");
  const evidence = state.evidenceItems.filter((e) => ids.has(e.schoolId) && e.status === "added");
  return (
    <div className="space-y-6">
      <PageHeader title="Review queue" description="Accept a record, or return it with a reason. Only accepted records count towards scorecards." breadcrumbs={[{ label: "Schools", href: "/mentor" }, { label: "Review queue" }]} />
      <Tabs
        label="Review queue"
        items={[
          {
            value: "reports", label: "Activity reports", count: reports.length,
            content: reports.length ? (
              <div className="space-y-5">
                {reports.map((a) => (
                  <Section key={a.id} title={a.title} description={`${name(a.schoolId)}, submitted by ${state.users.find((u) => u.id === a.teacherId)?.fullName}`} action={<ReportDecision activity={a} />}>
                    <div className="mb-4"><PillarMark number={a.pillarNumber} /><p className="mt-1 text-sm text-ink"><span className="text-ink-muted">Expected outcome: </span>{a.expectedOutcome}</p></div>
                    <ReportFacts activity={a} />
                  </Section>
                ))}
              </div>
            ) : <Muted>No activity reports are waiting.</Muted>,
          },
          {
            value: "evidence", label: "Evidence", count: evidence.length,
            content: evidence.length ? (
              <div className="space-y-5">
                {evidence.map((e) => (
                  <Section key={e.id} title={e.title} description={name(e.schoolId)} action={<EvidenceDecision item={e} />}>
                    <PillarMark number={state.evidenceRequirements.find((r) => r.id === e.requirementId)?.pillarNumber ?? null} />
                    <EvidenceSource item={e} />
                  </Section>
                ))}
              </div>
            ) : <Muted>No evidence is waiting.</Muted>,
          },
        ]}
      />
    </div>
  );
}

function VisitActions({ schoolId }: { schoolId: string }) {
  const today = useToday();
  const { state, run } = useWorkspace();
  const planned = state.visits.find((v) => v.schoolId === schoolId && v.status === "planned");
  if (!planned)
    return (
      <Modal title="Plan a monthly visit" trigger={<Button size="sm" variant="secondary">Plan visit</Button>}>
        {(close) => (
          <ActionForm submitLabel="Plan visit" onDone={close} onSubmit={(v) => run("planVisit", { schoolId, plannedOn: v.text("plannedOn") })}>
            <Field label="Visit date"><Input type="date" name="plannedOn" min={today} defaultValue={addPlainDays(today, 14)} /></Field>
          </ActionForm>
        )}
      </Modal>
    );
  return (
    <Modal wide title="Record monthly visit" description="Activity counts are filled in from the school's records. The Principal must agree the notes." trigger={<Button size="sm" variant="secondary">Record visit</Button>}>
      {(close) => (
        <ActionForm
          submitLabel="Send to Principal"
          onDone={close}
          onSubmit={(v) => run("recordVisit", { id: planned.id, heldOn: v.text("heldOn"), observation: v.text("observation"), pillarNotes: PILLARS.map((p) => ({ pillarNumber: p.number, mainResult: v.text(`result-${p.number}`), helpNeeded: v.text(`help-${p.number}`) })) })}
        >
          <Field label="Visit held on" hint={`Planned for ${formatDisplayDate(planned.plannedOn)}.`}><Input type="date" name="heldOn" max={today} defaultValue={today} /></Field>
          <Field label="Overall observation" hint="Do not enter student names, contact details or incident details."><Textarea name="observation" /></Field>
          <fieldset className="space-y-3">
            <legend className="text-sm font-medium text-ink">Pillar notes (at least one)</legend>
            {PILLARS.map((p) => (
              <div key={p.number} className="grid gap-2 sm:grid-cols-2">
                <Input name={`result-${p.number}`} aria-label={`${p.name}: main result`} placeholder={`${p.shortName}: main result`} />
                <Input name={`help-${p.number}`} aria-label={`${p.name}: help needed`} placeholder="Help needed (optional)" />
              </div>
            ))}
          </fieldset>
        </ActionForm>
      )}
    </Modal>
  );
}

export function MentorSchool({ schoolId }: { schoolId: string }) {
  const { state, rows } = useMentorSchools();
  const row = rows.find((r) => r.school.id === schoolId);
  if (!row) return null;
  const { school, workload: w, progress, behind } = row;
  const reports = state.activities.filter((a) => a.schoolId === schoolId && ["report_submitted", "report_due"].includes(a.status));
  const advice = recommendations(state, schoolId, progress.pillars);
  return (
    <div className="space-y-6">
      <PageHeader
        title={school.name}
        description={`${school.board}, ${school.city}. Current stage: ${currentStageName(state, schoolId)}.`}
        breadcrumbs={[{ label: "Schools", href: "/mentor" }, { label: school.name }]}
        actions={<><VisitActions schoolId={schoolId} /><Button asChild size="sm" variant="secondary"><Link href={`/school/${schoolId}`}>Open school dashboard</Link></Button><Button asChild size="sm"><Link href={`/mentor/schools/${schoolId}/check-ins/new`}>Record check-in</Link></Button></>}
      />
      <StatRow
        items={[
          { label: "Progress to date", value: score(progress.overall) },
          { label: "Reports to review", value: w.reportsToReview, href: "/mentor/reviews" },
          { label: "Evidence to review", value: w.evidenceToReview, href: "/mentor/reviews" },
          { label: "Overdue reports", value: w.reportsOverdue, tone: w.reportsOverdue ? "danger" : undefined },
          { label: "Open actions", value: w.openActions, detail: `${w.overdueActions} overdue` },
        ]}
      />
      <Section title="Pending reports" description="Submitted reports can be accepted or returned here." flush>
        <Table caption="Pending reports" empty="No reports are pending." head={["Activity", "Owner", "Planned", "Status", { label: "Action", right: true }]}>
          {reports.map((a) => (
            <tr key={a.id}>
              <Td><Link href={`/school/${schoolId}/activities/${a.id}`} className="font-medium text-ink hover:text-primary hover:underline">{a.title}</Link></Td>
              <Td>{state.users.find((u) => u.id === a.teacherId)?.fullName}</Td><Td className="whitespace-nowrap">{formatDisplayDate(a.plannedOn)}</Td><Td><StatusLabel status={a.status} /></Td>
              <Td right>{a.status === "report_submitted" ? <div className="flex justify-end"><ReportDecision activity={a} /></div> : "Waiting for school"}</Td>
            </tr>
          ))}
        </Table>
      </Section>
      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Six pillars" description="Session to date, from accepted records only.">
          <BarList items={progress.pillars.map((p) => ({ label: PILLARS[p.pillarNumber - 1]!.name, value: p.score, href: `/school/${schoolId}/pillars/${p.pillarNumber}`, note: <BandLabel band={p.band} /> }))} />
        </Section>
        <Section title="Recommended focus">
          {advice.length || behind.length ? (
            <ul className="space-y-3 text-sm">
              {advice.slice(0, 4).map((r) => <li key={r.pillarNumber}><p className="font-medium text-ink">{PILLARS[r.pillarNumber - 1]?.shortName}: {r.gap}</p><p className="text-ink-muted">{r.action}</p></li>)}
              {behind.filter((b) => !advice.some((a) => a.pillarNumber === b.pillarNumber)).map((b) => <li key={b.pillarNumber}><p className="font-medium text-ink">{PILLARS[b.pillarNumber - 1]?.shortName}</p><p className="text-ink-muted">{b.reasons.join(" ")}</p></li>)}
            </ul>
          ) : <Muted>{progress.overall === null ? "Recommendations appear once the year plan is approved." : "All pillars are on track."}</Muted>}
        </Section>
      </div>
      <Tabs
        label="Mentoring records"
        items={[
          { value: "actions", label: "Action points", count: w.openActions, content: <Section title="Improvement actions" flush><ActionTable actions={state.actions.filter((a) => a.schoolId === schoolId)} /></Section> },
          { value: "recovery", label: "Recovery plans", count: w.openRecovery, content: <RecoveryList schoolId={schoolId} /> },
          { value: "check-ins", label: "Weekly check-ins", content: <CheckInList schoolId={schoolId} /> },
          { value: "visits", label: "Monthly visits", content: <VisitList schoolId={schoolId} /> },
        ]}
      />
    </div>
  );
}

export function MentorCheckIn({ schoolId }: { schoolId: string }) {
  const today = useToday();
  const { state, run } = useWorkspace();
  const router = useRouter();
  const school = state.schools.find((s) => s.id === schoolId);
  const last = state.checkIns.filter((c) => c.schoolId === schoolId).sort((a, b) => b.heldOn.localeCompare(a.heldOn))[0];
  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="Record weekly check-in" description={school?.name} breadcrumbs={[{ label: "Schools", href: "/mentor" }, { label: school?.name ?? "School", href: `/mentor/schools/${schoolId}` }, { label: "Check-in" }]} />
      {last && <Section title={`Previous check-in, ${formatDisplayDate(last.heldOn)}`}><p className="text-sm text-ink"><span className="text-ink-muted">Agreed next step: </span>{last.nextStep}</p></Section>}
      <Section title="This week">
        <ActionForm submitLabel="Save check-in" onDone={() => router.push(`/mentor/schools/${schoolId}`)} onSubmit={(v) => run("logCheckIn", { schoolId, heldOn: v.text("heldOn"), done: v.text("done"), due: v.text("due"), blocked: v.text("blocked"), nextStep: v.text("nextStep") })}>
          <Field label="Date"><Input type="date" name="heldOn" max={today} defaultValue={today} className="sm:max-w-52" /></Field>
          <Field label="What was done"><Textarea name="done" /></Field>
          <Field label="What is due"><Textarea name="due" /></Field>
          <Field label="What is blocked" hint="Write “None” if nothing is blocked."><Textarea name="blocked" /></Field>
          <Field label="Next step" hint="Do not enter student names, contact details or incident details."><Textarea name="nextStep" /></Field>
        </ActionForm>
      </Section>
    </div>
  );
}
