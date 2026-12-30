"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { NoPermissionState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { can } from "@/lib/auth/permissions";
import { PILLARS } from "@/lib/constants/pillars";
import { formatDisplayDate } from "@/lib/dates";
import { DEMO_TODAY } from "@/lib/demo/clock";
import { addDays, blockedDateFor, canWorkOnActivity, sectionTotals, type CommandInput } from "@/lib/demo/engine";
import { ACTIVITY_CHECKS } from "@/lib/demo/seed/reference";
import { ACTIVITY_TYPES, CURRENT_QUARTER, approvedPlan, schoolStaff } from "@/lib/demo/selectors";
import type { DemoActivity, DemoAnnualPlan, DemoAudit, DemoBlockedDate, DemoEvidenceItem, DemoSchool } from "@/lib/demo/types";
import { QUARTER_LABELS } from "@/lib/programme-year";
import { ActionForm, Field, Section } from "@/components/shared/kit";
import { useDemoSession } from "./shell";

const PRIVACY = "Do not enter student names, contact details or incident details.";
const TYPES = Object.keys(ACTIVITY_TYPES) as Array<DemoActivity["type"]>;
const checkbox = "h-4 w-4 shrink-0 accent-primary";

/** Choose from the listed values only, so a form can never submit an unknown option. */
const pick = <T extends string>(options: readonly T[], value: string, fallback: T): T => options.find((o) => o === value) ?? fallback;

/* ------------------------------------------------------------- activities */

export function ActivityFormPage({ schoolId, activityId }: { schoolId: string; activityId?: string }) {
  const { state, session, user, run } = useDemoSession();
  const router = useRouter();
  const school = state.schools.find((s) => s.id === schoolId);
  const existing = state.activities.find((a) => a.id === activityId && a.schoolId === schoolId);
  const list = `/school/${schoolId}/activities`;

  // A pillar lead may only create the types that belong to their pillars.
  const types = TYPES.filter((t) => session.role !== "pillar_lead" || school?.pillarLeads.some((l) => l.userId === user.id && ACTIVITY_TYPES[t].pillars.includes(l.pillarNumber)));
  const [type, setType] = React.useState<DemoActivity["type"]>(existing?.type ?? types[0] ?? "ai_lesson");
  const [plannedOn, setPlannedOn] = React.useState(existing?.plannedOn ?? addDays(DEMO_TODAY, 14));

  if (!school) return null;
  if (!can(session.role, "activity.create") || (activityId && (!existing || existing.status !== "draft" || !canWorkOnActivity(state, session, existing))))
    return <NoPermissionState message="This account cannot create or edit this activity." backHref={list} backLabel="Back to activities" />;
  if (school.status !== "active" || !approvedPlan(state, schoolId))
    return <NoPermissionState message="Activities can be created once the school is active and the Principal has approved the annual plan." backHref={`/school/${schoolId}`} backLabel="Back to school" />;
  if (!types.length)
    return <NoPermissionState message="You do not lead a pillar yet. Ask your Coordinator to assign one." backHref={list} backLabel="Back to activities" />;

  const pillar = PILLARS[(ACTIVITY_TYPES[type].pillars[0] ?? 1) - 1];
  const clash = blockedDateFor(state, schoolId, plannedOn);
  const owners = session.role === "teacher" ? [user] : schoolStaff(state, schoolId);

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader title={existing ? "Edit activity" : "Create an activity"} description="Save a draft at any time. Submitting sends it to the Principal for approval." breadcrumbs={[{ label: "Activities", href: list }, { label: existing?.title ?? "New activity" }]} />
      {existing?.returnReason && <Section title="Returned by the Principal"><p className="text-sm text-ink">{existing.returnReason}</p></Section>}
      <Section title="Activity plan">
        <ActionForm
          submitLabel="Submit for approval"
          extra={<Button type="submit" variant="secondary" value="draft">Save draft</Button>}
          onDone={() => router.push(existing ? `${list}/${existing.id}` : list)}
          onSubmit={(v, intent) =>
            run("saveActivity", {
              ...(existing ? { id: existing.id } : {}),
              schoolId, type, plannedOn,
              title: v.text("title"), objective: v.text("objective"), expectedOutcome: v.text("expectedOutcome"),
              startTime: v.text("startTime"), venue: v.text("venue"), teacherId: v.text("teacherId"),
              supportLevel: pick(["guide", "assist", "deliver"] as const, v.text("supportLevel"), "guide"),
              ...(type === "cyber_capsule" ? { capsule: v.text("capsule") === "2" ? (2 as const) : (1 as const) } : {}),
              sectionsCovered: v.all("sections"),
              linkedPillars: v.all("linked").map(Number),
              clashOverrideReason: v.text("override"),
              checks: ACTIVITY_CHECKS.map((c) => ({ key: c.key, isDone: v.checked(`check-${c.key}`), notNeededReason: v.text(`reason-${c.key}`) })),
              submit: intent !== "draft",
            })
          }
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Activity type" hint={`Counts towards Pillar ${pillar?.number}: ${pillar?.name}.`}>
              <Select value={type} onChange={(e) => setType(pick(types, e.target.value, type))}>{types.map((t) => <option key={t} value={t}>{ACTIVITY_TYPES[t].label}</option>)}</Select>
            </Field>
            {type === "cyber_capsule" && <Field label="Capsule"><Select name="capsule" defaultValue={existing?.capsule ?? 1}><option value="1">Capsule 1: Digital hygiene</option><option value="2">Capsule 2: Online threats</option></Select></Field>}
            <Field label="Title" className="sm:col-span-2"><Input name="title" defaultValue={existing?.title} /></Field>
            <Field label="Objective" hint={PRIVACY}><Textarea name="objective" defaultValue={existing?.objective} /></Field>
            <Field label="Expected outcome" hint="What should be different or complete at the end?"><Textarea name="expectedOutcome" defaultValue={existing?.expectedOutcome} /></Field>
            <Field label="Planned date"><Input type="date" min={DEMO_TODAY} max={school.sessionEndsOn} value={plannedOn} onChange={(e) => setPlannedOn(e.target.value)} /></Field>
            <Field label="Start time"><Input type="time" name="startTime" defaultValue={existing?.startTime ?? "10:00"} /></Field>
            {clash && <Field label="Reason for using a blocked date" hint={`${clash.label} is blocked from ${formatDisplayDate(clash.startsOn)} to ${formatDisplayDate(clash.endsOn)}. Choose another date or give a reason.`} className="sm:col-span-2"><Input name="override" defaultValue={existing?.clashOverrideReason} /></Field>}
            <Field label="Venue"><Input name="venue" defaultValue={existing?.venue ?? "School campus"} /></Field>
            <Field label="Owner"><Select name="teacherId" defaultValue={existing?.teacherId ?? user.id}>{owners.map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}</Select></Field>
            <Field label="Mentor support"><Select name="supportLevel" defaultValue={existing?.supportLevel ?? "guide"}><option value="guide">Guide: advice only</option><option value="assist">Assist: joint delivery</option><option value="deliver">Deliver: mentor leads</option></Select></Field>
          </div>
          {type !== "teacher_training" && (
            <fieldset>
              <legend className="mb-2 text-sm font-medium text-ink">Class sections</legend>
              <div className="flex flex-wrap gap-x-5 gap-y-2">{school.classSections.map((c) => { const n = `${c.grade}${c.section}`; return <label key={c.id} className="flex min-h-9 items-center gap-2 text-sm"><input type="checkbox" name="sections" value={n} defaultChecked={existing?.sectionsCovered.includes(n)} className={checkbox} />{n}</label>; })}</div>
            </fieldset>
          )}
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-ink">Also supports (optional)</legend>
            <div className="flex flex-wrap gap-x-5 gap-y-2">{PILLARS.filter((p) => p.number !== pillar?.number).map((p) => <label key={p.number} className="flex min-h-9 items-center gap-2 text-sm"><input type="checkbox" name="linked" value={p.number} defaultChecked={existing?.linkedPillars.includes(p.number)} className={checkbox} />{p.shortName}</label>)}</div>
          </fieldset>
          <fieldset className="space-y-3">
            <legend className="mb-2 text-sm font-medium text-ink">Readiness check</legend>
            {ACTIVITY_CHECKS.filter((c) => c.key !== "approval").map((c) => {
              const row = existing?.checks.find((x) => x.key === c.key);
              return (
                <div key={c.key} className="grid items-center gap-2 sm:grid-cols-2">
                  <label className="flex min-h-9 items-center gap-2 text-sm"><input type="checkbox" name={`check-${c.key}`} defaultChecked={row?.isDone} className={checkbox} />{c.label}</label>
                  <Input name={`reason-${c.key}`} defaultValue={row?.notNeededReason} aria-label={`${c.label}: reason if not needed`} placeholder="Reason if not needed" />
                </div>
              );
            })}
            <p className="text-xs text-ink-muted">School approval is recorded when the Principal approves.</p>
          </fieldset>
        </ActionForm>
      </Section>
    </div>
  );
}

export function UpdateButton({ activity }: { activity: DemoActivity }) {
  const { run } = useDemoSession();
  return (
    <Modal title="Add an implementation update" trigger={<Button size="sm" variant="secondary">Add update</Button>}>
      {(close) => <ActionForm submitLabel="Add update" onDone={close} onSubmit={(v) => run("addActivityUpdate", { id: activity.id, text: v.text("text") })}><Field label="Update" hint={PRIVACY}><Textarea name="text" /></Field></ActionForm>}
    </Modal>
  );
}

export function ReportButton({ activity }: { activity: DemoActivity }) {
  const { state, run } = useDemoSession();
  const school = state.schools.find((s) => s.id === activity.schoolId);
  if (!school) return null;
  const r = activity.report;
  const training = activity.type === "teacher_training";
  const totals = sectionTotals(school, activity.sectionsCovered);
  return (
    <Modal wide title={r ? "Correct the activity report" : "Submit the activity report"} description={activity.title} trigger={<Button size="sm">{r ? "Correct report" : "Submit report"}</Button>}>
      {(close) => (
        <ActionForm
          submitLabel="Send to mentor"
          onDone={close}
          onSubmit={(v) =>
            run("submitReport", {
              id: activity.id, conductedOn: v.text("conductedOn"),
              girls: training ? 0 : v.number("girls"), boys: training ? 0 : v.number("boys"), teachers: v.number("teachers"), guests: v.number("guests"),
              outcomeText: v.text("outcome"), whatStudentsLearnt: v.text("learnt"), whatToChange: v.text("change"), rating: v.number("rating"),
              ...(activity.type === "cyber_capsule" ? { quizAverage: v.number("quizAverage"), quizRespondents: v.number("quizRespondents") } : {}),
            })
          }
        >
          {r?.reviewNote && <p className="rounded-md border border-attention/25 bg-attention-soft px-3 py-2 text-sm text-ink"><span className="font-medium">Mentor: </span>{r.reviewNote}</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Conducted on"><Input type="date" name="conductedOn" min={school.sessionStartsOn} max={DEMO_TODAY} defaultValue={r?.conductedOn ?? (activity.plannedOn < DEMO_TODAY ? activity.plannedOn : DEMO_TODAY)} /></Field>
            <Field label="How well did it go?"><Select name="rating" defaultValue={r?.rating ?? 4}>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} of 5</option>)}</Select></Field>
            {!training && <>
              <Field label="Girls attended" hint={`Up to ${totals.girls} in the covered sections.`}><Input type="number" name="girls" min={0} max={totals.girls} defaultValue={r?.girls} /></Field>
              <Field label="Boys attended" hint={`Up to ${totals.boys} in the covered sections.`}><Input type="number" name="boys" min={0} max={totals.boys} defaultValue={r?.boys} /></Field>
            </>}
            <Field label="Teachers"><Input type="number" name="teachers" min={0} defaultValue={r?.teachers} /></Field>
            <Field label="Guests"><Input type="number" name="guests" min={0} defaultValue={r?.guests ?? 0} /></Field>
            {activity.type === "cyber_capsule" && <>
              <Field label="Quiz average (%)"><Input type="number" name="quizAverage" min={0} max={100} step="any" defaultValue={r?.quizAverage} /></Field>
              <Field label="Quiz respondents"><Input type="number" name="quizRespondents" min={1} defaultValue={r?.quizRespondents} /></Field>
            </>}
          </div>
          <Field label="Outcome" hint={PRIVACY}><Textarea name="outcome" defaultValue={r?.outcomeText} /></Field>
          <Field label={training ? "What teachers learnt" : "What students learnt"}><Textarea name="learnt" defaultValue={r?.whatStudentsLearnt} /></Field>
          <Field label="What to change next time"><Textarea name="change" defaultValue={r?.whatToChange} /></Field>
        </ActionForm>
      )}
    </Modal>
  );
}

/* ---------------------------------------------------------- evidence, lab */

export function EvidenceButton({ schoolId, requirementId, existing }: { schoolId: string; requirementId: string; existing?: DemoEvidenceItem }) {
  const { state, run } = useDemoSession();
  const requirement = state.evidenceRequirements.find((r) => r.id === requirementId);
  if (!requirement) return null;
  const activities = state.activities.filter((a) => a.schoolId === schoolId && a.report && (requirement.pillarNumber === null || a.pillarNumber === requirement.pillarNumber));
  return (
    <Modal title={requirement.label} description="The record stays in the school's own storage. Only its link or location is saved here." trigger={<Button size="sm" variant="secondary">{existing ? "Correct" : "Add"}<span className="sr-only"> {requirement.label}</span></Button>}>
      {(close) => (
        <ActionForm
          submitLabel="Send for review"
          onDone={close}
          onSubmit={(v) => run("saveEvidence", {
            ...(existing ? { id: existing.id } : {}), schoolId, requirementId, evidenceOn: v.text("evidenceOn"),
            ...(v.text("activityId") ? { activityId: v.text("activityId") } : {}),
            storage: v.text("storage") === "held_at_school" ? "held_at_school" : "link", url: v.text("url"),
            hasStudentMedia: v.checked("media"), consentConfirmed: v.checked("consent"),
          })}
        >
          {existing?.reviewNote && <p className="rounded-md border border-attention/25 bg-attention-soft px-3 py-2 text-sm text-ink"><span className="font-medium">Mentor: </span>{existing.reviewNote}</p>}
          <Field label="Date of the record"><Input type="date" name="evidenceOn" max={DEMO_TODAY} defaultValue={existing?.evidenceOn ?? DEMO_TODAY} /></Field>
          <Field label="Where is it kept?"><Select name="storage" defaultValue={existing?.storage ?? "link"}><option value="link">Online, in the school&apos;s own drive</option><option value="held_at_school">On paper at the school</option></Select></Field>
          <Field label="Link (online records)" hint="Must start with https://. For a demonstration use a .example address."><Input name="url" type="url" defaultValue={existing?.url} placeholder="https://" autoComplete="off" /></Field>
          {activities.length > 0 && <Field label="Related activity (optional)"><Select name="activityId" defaultValue={existing?.activityId ?? ""}><option value="">None</option>{activities.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}</Select></Field>}
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="media" defaultChecked={existing?.hasStudentMedia ?? requirement.requiresLinkForStudentMedia} className={`mt-0.5 ${checkbox}`} />The record shows students in photos or video</label>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="consent" className={`mt-0.5 ${checkbox}`} />The school holds written parental consent for every student shown</label>
        </ActionForm>
      )}
    </Modal>
  );
}

export function LabWeekButton({ schoolId }: { schoolId: string }) {
  const { run } = useDemoSession();
  return (
    <Modal title="Record a lab week" description="Saving a week that already exists updates it." trigger={<Button size="sm">Record week</Button>}>
      {(close) => (
        <ActionForm submitLabel="Save week" onDone={close} onSubmit={(v) => run("saveLabWeek", { schoolId, weekStartsOn: v.text("week"), timetabled: v.number("timetabled"), used: v.number("used") })}>
          <Field label="Week starting (Monday)"><Input type="date" name="week" max={DEMO_TODAY} step={7} min="2026-03-30" defaultValue="2026-12-21" /></Field>
          <div className="grid grid-cols-2 gap-4"><Field label="Timetabled periods"><Input type="number" name="timetabled" min={1} max={60} /></Field><Field label="Periods used"><Input type="number" name="used" min={0} max={60} /></Field></div>
        </ActionForm>
      )}
    </Modal>
  );
}

/* -------------------------------------------------------- readiness audit */

export function StartAuditButton({ schoolId }: { schoolId: string }) {
  const { run } = useDemoSession();
  return (
    <Modal title="Start the readiness audit" trigger={<Button size="sm">Start audit</Button>}>
      {(close) => <ActionForm submitLabel="Start audit" onDone={close} onSubmit={(v) => run("startAudit", { schoolId, visitOn: v.text("visitOn") })}><Field label="Baseline visit date"><Input type="date" name="visitOn" defaultValue={DEMO_TODAY} /></Field></ActionForm>}
    </Modal>
  );
}

const ANSWERS = ["yes", "partly", "no"] as const;

export function AuditPillarForm({ schoolId, audit, pillarNumber }: { schoolId: string; audit: DemoAudit; pillarNumber: number }) {
  const { state, run } = useDemoSession();
  const questions = state.auditQuestions.filter((q) => q.pillarNumber === pillarNumber);
  return (
    <ActionForm
      submitLabel="Save answers"
      submitVariant="secondary"
      onSubmit={(v) =>
        run("saveAuditAnswers", {
          schoolId,
          answers: questions.flatMap((q) => {
            const answer = ANSWERS.find((a) => a === v.text(q.id));
            return answer ? [{ questionId: q.id, answer, note: v.text(`note-${q.id}`) }] : [];
          }),
        })
      }
    >
      {questions.map((q) => {
        const given = audit.answers.find((a) => a.questionId === q.id);
        return (
          <fieldset key={q.id} className="space-y-2 border-b border-border pb-4 last:border-0">
            <legend className="text-sm font-medium text-ink">{q.text}</legend>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              {ANSWERS.map((a) => <label key={a} className="flex min-h-9 items-center gap-2 text-sm capitalize"><input type="radio" name={q.id} value={a} defaultChecked={given?.answer === a} className={checkbox} />{a}</label>)}
              <Input name={`note-${q.id}`} defaultValue={given?.note} aria-label={`Note: ${q.text}`} placeholder="Note (needed for Partly or No)" className="min-w-48 flex-1" />
            </div>
          </fieldset>
        );
      })}
    </ActionForm>
  );
}

export function LevelButton({ schoolId, pillarNumber, level }: { schoolId: string; pillarNumber: number; level: number }) {
  const { run } = useDemoSession();
  return (
    <Modal title={`Adjust level: ${PILLARS[pillarNumber - 1]?.name}`} description="The suggested level comes from the three answers. Changing an answer resets it." trigger={<Button size="sm" variant="ghost">Adjust level</Button>}>
      {(close) => <ActionForm submitLabel="Save level" onDone={close} onSubmit={(v) => run("setPillarLevel", { schoolId, pillarNumber, level: ([1, 2, 3, 4] as const).find((n) => n === v.number("level")) ?? 1 })}><Field label="Level"><Select name="level" defaultValue={level}>{[1, 2, 3, 4].map((n) => <option key={n} value={n}>Level {n}</option>)}</Select></Field></ActionForm>}
    </Modal>
  );
}

const SURVEYS = [["teacher_ai", "Teacher AI readiness"], ["student_ai", "Student AI awareness"], ["student_cyber", "Student cyber-safety awareness"]] as const;

export function AuditSummaryForm({ schoolId, audit }: { schoolId: string; audit: DemoAudit }) {
  const { run } = useDemoSession();
  return (
    <ActionForm
      submitLabel="Save gaps and surveys"
      submitVariant="secondary"
      onSubmit={(v) => run("saveAuditSummary", {
        schoolId, gaps: v.all("gap"),
        // A survey left completely blank is simply not entered yet.
        surveys: SURVEYS.flatMap(([survey]) => v.text(`${survey}-n`).trim() || v.text(`${survey}-s`).trim() ? [{ survey, respondents: v.number(`${survey}-n`), averageScore: v.number(`${survey}-s`) }] : []),
      })}
    >
      <fieldset className="space-y-2"><legend className="mb-2 text-sm font-medium text-ink">Up to three priority gaps</legend>{[0, 1, 2].map((i) => <Input key={i} name="gap" aria-label={`Priority gap ${i + 1}`} defaultValue={audit.gaps[i]} />)}</fieldset>
      <fieldset className="space-y-3"><legend className="mb-2 text-sm font-medium text-ink">Survey totals</legend>
        {SURVEYS.map(([key, label]) => { const s = audit.surveys.find((x) => x.survey === key); return <div key={key} className="grid gap-3 sm:grid-cols-2"><Field label={`${label}: respondents`}><Input type="number" min={0} name={`${key}-n`} defaultValue={s?.respondents} /></Field><Field label={`${label}: average (%)`}><Input type="number" min={0} max={100} step="any" name={`${key}-s`} defaultValue={s?.averageScore} /></Field></div>; })}
      </fieldset>
    </ActionForm>
  );
}

/* ------------------------------------------------------ plan and calendar */

export function PlanForm({ schoolId, plan }: { schoolId: string; plan: DemoAnnualPlan }) {
  const { run } = useDemoSession();
  return (
    <ActionForm
      submitLabel="Submit to Principal"
      extra={<Button type="submit" variant="secondary" value="draft">Save draft</Button>}
      onSubmit={(v, intent) => run("savePlan", {
        schoolId, goals: v.all("goal"), submit: intent !== "draft",
        targets: Object.fromEntries(plan.targets.map((t) => [t.key, v.number(t.key)])),
        startsLater: Object.fromEntries(PILLARS.map((p) => [p.number, v.text(`later-${p.number}`)])),
      })}
    >
      <fieldset className="space-y-2"><legend className="mb-2 text-sm font-medium text-ink">School goals (one to three)</legend>{[0, 1, 2].map((i) => <Input key={i} name="goal" aria-label={`Goal ${i + 1}`} defaultValue={plan.goals[i]} />)}</fieldset>
      {PILLARS.map((p) => (
        <fieldset key={p.number} className="space-y-3 border-t border-border pt-4">
          <legend className="float-left mb-3 w-full text-sm font-semibold text-ink">{p.name}</legend>
          <div className="clear-both grid gap-4 sm:grid-cols-3">
            {plan.targets.filter((t) => t.pillarNumber === p.number).map((t) => <Field key={t.key} label={t.label} hint={`Suggested: ${t.suggestedValue}${t.unit === "%" ? "%" : ""}`}><Input type="number" name={t.key} min={0} max={t.unit === "%" ? 100 : 1000} defaultValue={t.agreedValue} /></Field>)}
          </div>
          <Input name={`later-${p.number}`} defaultValue={plan.startsLaterPillars[p.number]} aria-label={`${p.name}: reason for a later start`} placeholder="If this pillar starts after Q1, say why" />
        </fieldset>
      ))}
    </ActionForm>
  );
}

const KINDS = ["holiday", "exam", "practical", "event"] as const satisfies readonly DemoBlockedDate["kind"][];

export function BlockDatesButton({ school }: { school: DemoSchool }) {
  const { run } = useDemoSession();
  return (
    <Modal title="Block dates" description="Activities on blocked dates need a written reason." trigger={<Button size="sm">Block dates</Button>}>
      {(close) => (
        <ActionForm submitLabel="Block dates" onDone={close} onSubmit={(v) => run("addBlockedDate", { schoolId: school.id, startsOn: v.text("from"), endsOn: v.text("to"), kind: pick(KINDS, v.text("kind"), "event"), label: v.text("label") })}>
          <Field label="Reason"><Input name="label" /></Field>
          <Field label="Type"><Select name="kind">{KINDS.map((k) => <option key={k} value={k}>{k === "exam" ? "Examination" : k === "practical" ? "Practical examination" : k === "event" ? "School event" : "Holiday"}</option>)}</Select></Field>
          <div className="grid grid-cols-2 gap-4"><Field label="From"><Input type="date" name="from" min={school.sessionStartsOn} max={school.sessionEndsOn} /></Field><Field label="To"><Input type="date" name="to" min={school.sessionStartsOn} max={school.sessionEndsOn} /></Field></div>
        </ActionForm>
      )}
    </Modal>
  );
}

/* ------------------------------------------------------- team, indicators */

export function PillarLeadButton({ school, pillarNumber }: { school: DemoSchool; pillarNumber: number }) {
  const { state, run } = useDemoSession();
  return (
    <Modal title={`Lead for ${PILLARS[pillarNumber - 1]?.name}`} description="One person can lead at most two pillars." trigger={<Button size="sm" variant="ghost">Change<span className="sr-only"> lead for pillar {pillarNumber}</span></Button>}>
      {(close) => <ActionForm submitLabel="Save lead" onDone={close} onSubmit={(v) => run("setPillarLead", { schoolId: school.id, pillarNumber, userId: v.text("userId") || null })}><Field label="Pillar lead"><Select name="userId" defaultValue={school.pillarLeads.find((l) => l.pillarNumber === pillarNumber)?.userId ?? ""}><option value="">Not assigned</option>{schoolStaff(state, school.id).map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}</Select></Field></ActionForm>}
    </Modal>
  );
}

export function AddClubButton({ schoolId }: { schoolId: string }) {
  const { state, run } = useDemoSession();
  return (
    <Modal title="Add a student club" description="Record the club and its teacher only, never its student members." trigger={<Button size="sm" variant="secondary">Add club</Button>}>
      {(close) => (
        <ActionForm submitLabel="Add club" onDone={close} onSubmit={(v) => run("addClub", { schoolId, name: v.text("name"), championId: v.text("championId"), meetingDay: v.text("day") })}>
          <Field label="Club name"><Input name="name" /></Field>
          <Field label="Teacher in charge"><Select name="championId">{schoolStaff(state, schoolId).map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}</Select></Field>
          <Field label="Meeting day"><Select name="day">{["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map((d) => <option key={d}>{d}</option>)}</Select></Field>
        </ActionForm>
      )}
    </Modal>
  );
}

export function IndicatorsButton({ schoolId }: { schoolId: string }) {
  const { state, run } = useDemoSession();
  const rows = state.indicators.filter((i) => i.schoolId === schoolId).sort((a, b) => b.quarter.localeCompare(a.quarter));
  const latest = rows[0];
  const input = (v: { number: (n: string) => number }): CommandInput<"confirmIndicators"> => ({ schoolId, certifiedTeachers: v.number("certified"), testedPrototypes: v.number("prototypes") });
  return (
    <Modal title={`Confirm counts for ${QUARTER_LABELS[CURRENT_QUARTER]}`} description="Totals since April. They feed the live scorecard and are not covered by activity reports." trigger={<Button size="sm" variant="secondary">Confirm counts</Button>}>
      {(close) => (
        <ActionForm submitLabel="Confirm counts" onDone={close} onSubmit={(v) => run("confirmIndicators", input(v))}>
          <Field label="Teachers certified"><Input type="number" min={0} name="certified" defaultValue={latest?.certifiedTeachers} /></Field>
          <Field label="Student prototypes tested"><Input type="number" min={0} name="prototypes" defaultValue={latest?.testedPrototypes} /></Field>
        </ActionForm>
      )}
    </Modal>
  );
}
