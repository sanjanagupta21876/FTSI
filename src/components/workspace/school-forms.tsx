"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { NoPermissionState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { can } from "@/lib/auth/permissions";
import { PILLARS } from "@/lib/constants/pillars";
import { addPlainDays, formatDisplayDate, weekStart } from "@/lib/dates";
import { blockedDateFor, canWorkOnActivity, sectionTotals } from "@/lib/workspace/selectors";
import type { CommandInput } from "@/lib/workspace/commands";
import { YEAR_STEPS, stepDefaults, stepRecord, yearStep } from "@/lib/workspace/plan-steps";
import { ACTIVITY_CHECKS } from "@/lib/workspace/reference";
import { ACTIVITY_TYPES, currentQuarter, approvedPlan, lastImprovement, schoolStaff } from "@/lib/workspace/selectors";
import { SURVEY_PARTS, SURVEY_POINTS, surveyAverage, surveyTotal } from "@/lib/constants/surveys";
import type { ActivityRecord, AnnualPlanRecord, AuditKind, AuditRecord, BlockedDateRecord, EvidenceItemRecord, SchoolRecord } from "@/lib/workspace/types";
import { QUARTER_LABELS } from "@/lib/programme-year";
import { ActionForm, Field, Section } from "@/components/shared/kit";
import { StepForm } from "@/components/shared/step-form";
import { draftValue } from "@/lib/form-draft";
import { settle } from "@/lib/outcome";
import { useToday, useWorkspace } from "@/components/workspace/context";

const PRIVACY = "Do not enter student names, contact details or incident details.";
/** Kept on the device, not only in the tab, so a lost connection does not lose a report. */
export const reportDraftKey = (activityId: string, userId: string) => `report:${activityId}:${userId}`;
const TYPES = Object.keys(ACTIVITY_TYPES) as Array<ActivityRecord["type"]>;
const checkbox = "h-5 w-5 shrink-0 accent-primary";
const choice = "flex min-h-11 items-center gap-2.5 text-sm text-ink sm:min-h-9";

/** Choose from the listed values only, so a form can never submit an unknown option. */
const pick = <T extends string>(options: readonly T[], value: string, fallback: T): T => options.find((o) => o === value) ?? fallback;

/* ------------------------------------------------------------- activities */

/** Choosing another year-plan step starts the form again with that step's details. */
export function ActivityFormPage(props: { schoolId: string; activityId?: string }) {
  return <ActivityForm key={useSearchParams().toString()} {...props} />;
}

function ActivityForm({ schoolId, activityId }: { schoolId: string; activityId?: string }) {
  const today = useToday();
  const { state, session, user, run } = useWorkspace();
  const router = useRouter();
  const params = useSearchParams();
  const asked = params.get("date") ?? "";
  const day = /^\d{4}-\d{2}-\d{2}$/.test(asked) && asked >= today ? asked : "";
  const step = yearStep(params.get("step"), params.get("time"));
  const draftKey = `activity:${schoolId}:${user.id}:${activityId ?? `new${step ? `-${step.code}-${step.occurrence}` : day}`}`;
  const school = state.schools.find((s) => s.id === schoolId);
  const existing = state.activities.find((a) => a.id === activityId && a.schoolId === schoolId);
  const list = `/school/${schoolId}/activities`;

  // A step keeps its pillar, so only that pillar's types fit.
  const from = existing ? yearStep(existing.stepCode ?? null, existing.stepOccurrence ?? 1) : step;
  const planned = from && school ? stepRecord(approvedPlan(state, schoolId), from) : undefined;
  const start = from && !existing ? stepDefaults(from) : undefined;
  const types = TYPES.filter((t) => !from || ACTIVITY_TYPES[t].pillars.includes(from.pillarNumber));
  const [type, setType] = React.useState<ActivityRecord["type"]>(() => pick(types, draftValue(draftKey, "type") ?? "", existing?.type ?? start?.type ?? types[0] ?? "ai_lesson"));
  const [chosen, setChosen] = React.useState(() => Number(draftValue(draftKey, "pillar") ?? from?.pillarNumber ?? existing?.pillarNumber ?? 1));
  const [plannedOn, setPlannedOn] = React.useState(() => draftValue(draftKey, "plannedOn") ?? existing?.plannedOn ?? (planned?.plannedOn && planned.plannedOn >= today ? planned.plannedOn : day || addPlainDays(today, 14)));

  if (!school) return null;
  if (!can(session.role, "activity.create") || (activityId && (!existing || existing.status !== "draft" || !canWorkOnActivity(state, session, existing))))
    return <NoPermissionState message="This account cannot create or edit this activity." backHref={list} backLabel="Back to activities" />;
  if (school.status !== "active" || !approvedPlan(state, schoolId))
    return <NoPermissionState message="Activities can be created once the school is active and the Principal has approved the year plan." backHref={`/school/${schoolId}`} backLabel="Back to school" />;

  const own = ACTIVITY_TYPES[type].pillars;
  const pillar = PILLARS[(own.length === 1 ? own[0]! : chosen) - 1];
  const optionalClasses = type === "pillar_work";
  const agreed = lastImprovement(state, schoolId, type, from?.code);
  const steps = YEAR_STEPS.flatMap((s) => {
    const row = stepRecord(approvedPlan(state, schoolId), s);
    const begun = state.activities.some((a) => a.schoolId === schoolId && a.status !== "cancelled" && a.stepCode === s.code && (a.stepOccurrence ?? 1) === s.occurrence);
    return row?.status === "planned" && !begun ? [{ step: s, on: row.plannedOn ?? "", own: row.teacherId === user.id }] : [];
  }).sort((a, b) => Number(b.own) - Number(a.own) || a.on.localeCompare(b.on));
  const ticked = existing?.sectionsCovered ?? school.classSections.filter((c) => planned?.sectionIds.includes(c.id)).map((c) => `${c.grade}${c.section}`);
  const clash = blockedDateFor(state, schoolId, plannedOn);
  const owners = session.role === "teacher" ? [user] : schoolStaff(state, schoolId);

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader title={existing ? "Edit activity" : "Create an activity"} breadcrumbs={[{ label: "Activities", href: list }, { label: existing?.title ?? "New activity" }]} />
      {existing?.returnReason && <Section title="Returned by the Principal"><p className="text-sm text-ink">{existing.returnReason}</p></Section>}
      {!existing && steps.length > 0 && (
        <Field label="Start from" hint="A step of the year plan fills in the details for you.">
          <Select value={from ? `step=${from.code}&time=${from.occurrence}` : ""} onChange={(e) => router.replace(`${list}/new${e.target.value ? `?${e.target.value}` : ""}`)}>
            <option value="">Blank activity</option>
            {steps.map(({ step: s, on }) => <option key={`${s.code}-${s.occurrence}`} value={`step=${s.code}&time=${s.occurrence}`}>{s.title} ({formatDisplayDate(on)})</option>)}
          </Select>
        </Field>
      )}
      {agreed && <Section title="Agreed last time"><p className="text-sm text-ink">{agreed.text}</p><p className="mt-1 text-xs text-ink-muted">Agreed on {formatDisplayDate(agreed.agreedAt)}.</p></Section>}
      <Section title={from ? from.title : "Activity plan"} description={from ? `From the year plan. Result: ${from.output.toLowerCase()}.` : undefined}>
        <StepForm
          draftKey={draftKey}
          submitLabel="Submit for approval"
          extra={<Button type="submit" variant="secondary" value="draft">Save draft</Button>}
          onDone={() => router.push(existing ? `${list}/${existing.id}` : list)}
          onSubmit={(v, intent) =>
            run("saveActivity", {
              ...(existing ? { id: existing.id } : {}),
              schoolId, type, pillarNumber: pillar?.number, plannedOn,
              ...(from ? { stepCode: from.code, stepOccurrence: from.occurrence } : {}),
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
          steps={[
            {
              title: "What",
              check: (v) => (v.text("title").trim().length < 5 ? "Enter a title of at least 5 characters." : v.text("objective").trim().length < 10 ? "Write the goal in at least 10 characters." : v.text("expectedOutcome").trim().length < 10 ? "Say what you expect at the end, in at least 10 characters." : null),
              content: (
                <>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Activity type" hint={`Counts towards Pillar ${pillar?.number}: ${pillar?.name}.`}>
                      <Select name="type" value={type} onChange={(e) => setType(pick(types, e.target.value, type))}>{types.map((t) => <option key={t} value={t}>{ACTIVITY_TYPES[t].label}</option>)}</Select>
                    </Field>
                    {type === "cyber_capsule" && <Field label="Capsule"><Select name="capsule" defaultValue={existing?.capsule ?? 1}><option value="1">Capsule 1: Digital hygiene</option><option value="2">Capsule 2: Online threats</option></Select></Field>}
                    {optionalClasses && !from && <Field label="Pillar"><Select name="pillar" value={chosen} onChange={(e) => setChosen(Number(e.target.value))}>{PILLARS.map((p) => <option key={p.number} value={p.number}>{p.number}. {p.name}</option>)}</Select></Field>}
                  </div>
                  <Field label="Title"><Input name="title" maxLength={100} defaultValue={existing?.title ?? from?.title} autoComplete="off" /></Field>
                  <Field label={type === "teacher_training" ? "What should teachers be able to do?" : optionalClasses ? "What do you want to achieve?" : "What should students be able to do?"} hint={PRIVACY}><Textarea name="objective" maxLength={300} defaultValue={existing?.objective} /></Field>
                  <Field label="What will you have at the end?" hint="For example, a finished worksheet, model or plan."><Textarea name="expectedOutcome" maxLength={300} defaultValue={existing?.expectedOutcome ?? from?.output} /></Field>
                  <fieldset>
                    <legend className="mb-2 text-sm font-medium text-ink">Also supports (optional)</legend>
                    <div className="flex flex-wrap gap-x-5">{PILLARS.filter((p) => p.number !== pillar?.number).map((p) => <label key={p.number} className={choice}><input type="checkbox" name="linked" value={p.number} defaultChecked={existing?.linkedPillars.includes(p.number)} className={checkbox} />{p.shortName}</label>)}</div>
                  </fieldset>
                </>
              ),
            },
            {
              title: "When and who",
              check: (v) => (v.text("plannedOn") < today || v.text("plannedOn") > school.sessionEndsOn ? `Choose a date from ${formatDisplayDate(today)} to ${formatDisplayDate(school.sessionEndsOn)}.` : !v.text("startTime") ? "Enter a start time." : clash && v.text("override").trim().length < 10 ? "This date is blocked. Choose another date, or give a reason of at least 10 characters." : v.text("venue").trim().length < 2 ? "Enter a venue." : type !== "teacher_training" && !optionalClasses && !v.all("sections").length ? "Choose at least one class." : null),
              content: (
                <>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Date"><Input type="date" name="plannedOn" min={today} max={school.sessionEndsOn} value={plannedOn} onChange={(e) => setPlannedOn(e.target.value)} /></Field>
                    <Field label="Start time"><Input type="time" name="startTime" defaultValue={existing?.startTime ?? "10:00"} /></Field>
                  </div>
                  {clash && (
                    <div role="alert" className="space-y-3 rounded-md border border-attention/30 bg-attention-soft p-3 text-sm text-ink">
                      <p><span className="font-semibold">{clash.label}:</span> blocked from {formatDisplayDate(clash.startsOn)} to {formatDisplayDate(clash.endsOn)}. Choose another date, or say why this one is needed.</p>
                      <Field label="Reason for using a blocked date"><Input name="override" defaultValue={existing?.clashOverrideReason} /></Field>
                    </div>
                  )}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Venue"><Input name="venue" maxLength={80} defaultValue={existing?.venue ?? "School campus"} /></Field>
                    <Field label="Teacher"><Select name="teacherId" defaultValue={existing?.teacherId ?? (owners.some((u) => u.id === planned?.teacherId) ? planned?.teacherId : user.id)}>{owners.map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}</Select></Field>
                  </div>
                  {type !== "teacher_training" && (
                    <fieldset>
                      <legend className="mb-2 text-sm font-medium text-ink">Classes{optionalClasses && <span className="font-normal text-ink-muted"> (leave empty for staff work)</span>}</legend>
                      <div className="grid grid-cols-3 gap-x-4 sm:grid-cols-6">{school.classSections.map((c) => { const n = `${c.grade}${c.section}`; return <label key={c.id} className={choice}><input type="checkbox" name="sections" value={n} defaultChecked={ticked.includes(n)} className={checkbox} />{n}</label>; })}</div>
                    </fieldset>
                  )}
                </>
              ),
            },
            {
              title: "Checks",
              content: (
                <>
                  <fieldset className="space-y-4">
                    <legend className="mb-3 text-sm text-ink-muted">Tick each item, or say why it is not needed.</legend>
                    {ACTIVITY_CHECKS.filter((c) => c.key !== "approval").map((c) => {
                      const row = existing?.checks.find((x) => x.key === c.key);
                      return (
                        <div key={c.key} className="grid items-center gap-x-4 gap-y-1 sm:grid-cols-2">
                          <label className={choice}><input type="checkbox" name={`check-${c.key}`} defaultChecked={row?.isDone} className={checkbox} />{c.label}</label>
                          <Input name={`reason-${c.key}`} defaultValue={row?.notNeededReason} aria-label={`${c.label}: reason if not needed`} placeholder="Reason if not needed" />
                        </div>
                      );
                    })}
                  </fieldset>
                  <Field label="Mentor support"><Select name="supportLevel" defaultValue={existing?.supportLevel ?? start?.supportLevel ?? "guide"}><option value="guide">Guide: advice only</option><option value="assist">Assist: joint delivery</option><option value="deliver">Deliver: mentor leads</option></Select></Field>
                </>
              ),
            },
          ]}
        />
      </Section>
    </div>
  );
}

export function UpdateButton({ activity }: { activity: ActivityRecord }) {
  const { run } = useWorkspace();
  return (
    <Modal title="Add an update" description={activity.title} trigger={<Button size="sm" variant="secondary">Add update</Button>}>
      {(close) => <ActionForm submitLabel="Add update" onDone={close} onSubmit={(v) => run("addActivityUpdate", { id: activity.id, text: v.text("text") })}><Field label="Update" hint={PRIVACY}><Textarea name="text" /></Field></ActionForm>}
    </Modal>
  );
}

/** Adds up the number fields around it while the person types. */
function AttendanceTotal({ names }: { names: string[] }) {
  const line = React.useRef<HTMLParagraphElement>(null);
  const [total, setTotal] = React.useState(0);
  const key = names.join();
  React.useEffect(() => {
    const form = line.current?.closest("form");
    if (!form) return;
    const update = () => {
      const data = new FormData(form);
      setTotal(key.split(",").reduce((n, name) => n + (Number(data.get(name)) || 0), 0));
    };
    update();
    form.addEventListener("input", update);
    return () => form.removeEventListener("input", update);
  }, [key]);
  return <p ref={line} aria-live="polite" className="rounded-md bg-surface-muted px-3 py-2 text-sm text-ink">Total present: <span className="font-semibold tabular-nums">{total}</span></p>;
}

export function ReportButton({ activity }: { activity: ActivityRecord }) {
  const today = useToday();
  const { state, user, run } = useWorkspace();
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
          draftKey={reportDraftKey(activity.id, user.id)}
          onDone={close}
          onSubmit={(v) =>
            run("submitReport", {
              id: activity.id, conductedOn: v.text("conductedOn"),
              girls: training ? 0 : v.number("girls"), boys: training ? 0 : v.number("boys"), teachers: v.number("teachers"), guests: v.number("guests"),
              outcomeText: v.text("outcome"), whatStudentsLearnt: v.text("learnt"), whatToChange: v.text("change"), rating: v.number("rating"),
              photoLinks: [v.text("photo1"), v.text("photo2")], photoConsent: v.checked("photoConsent"),
              ...(activity.type === "cyber_capsule" ? { quizAverage: v.number("quizAverage"), quizRespondents: v.number("quizRespondents") } : {}),
            })
          }
        >
          {r?.reviewNote && <p className="rounded-md border border-attention/25 bg-attention-soft px-3 py-2 text-sm text-ink"><span className="font-medium">Mentor: </span>{r.reviewNote}</p>}
          <div className="grid grid-cols-2 gap-x-4 gap-y-3">
            <Field label="Held on"><Input type="date" name="conductedOn" min={school.sessionStartsOn} max={today} defaultValue={r?.conductedOn ?? (activity.plannedOn < today ? activity.plannedOn : today)} /></Field>
            <Field label="How did it go?"><Select name="rating" defaultValue={r?.rating ?? 4}>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} of 5</option>)}</Select></Field>
            {!training && <>
              <Field label="Girls" hint={`Up to ${totals.girls}`}><Input type="number" inputMode="numeric" name="girls" min={0} max={totals.girls} defaultValue={r?.girls} /></Field>
              <Field label="Boys" hint={`Up to ${totals.boys}`}><Input type="number" inputMode="numeric" name="boys" min={0} max={totals.boys} defaultValue={r?.boys} /></Field>
            </>}
            <Field label="Teachers"><Input type="number" inputMode="numeric" name="teachers" min={0} defaultValue={r?.teachers} /></Field>
            <Field label="Guests"><Input type="number" inputMode="numeric" name="guests" min={0} defaultValue={r?.guests ?? 0} /></Field>
          </div>
          <AttendanceTotal names={training ? ["teachers", "guests"] : ["girls", "boys", "teachers", "guests"]} />
          {activity.type === "cyber_capsule" && (
            <div className="grid grid-cols-2 gap-4">
              <Field label="Quiz average (%)"><Input type="number" inputMode="decimal" name="quizAverage" min={0} max={100} step="any" defaultValue={r?.quizAverage} /></Field>
              <Field label="Quiz papers"><Input type="number" inputMode="numeric" name="quizRespondents" min={1} defaultValue={r?.quizRespondents} /></Field>
            </div>
          )}
          <Field label="What happened?" hint={PRIVACY}><Textarea name="outcome" className="min-h-16" defaultValue={r?.outcomeText} /></Field>
          <Field label={training ? "What did teachers learn?" : "What did students learn?"}><Textarea name="learnt" className="min-h-16" defaultValue={r?.whatStudentsLearnt} /></Field>
          <Field label="What will you change next time?"><Textarea name="change" className="min-h-16" defaultValue={r?.whatToChange} /></Field>
          <details className="rounded-md border border-border px-3 py-2" open={!!r?.photoLinks.length}>
            <summary className="flex min-h-9 cursor-pointer items-center text-sm font-medium text-primary">Add photos (optional)</summary>
            <div className="space-y-3 pb-2 pt-1">
              <p className="text-xs text-ink-muted">Keep photos in the school&apos;s Google Drive. Tap Share, then Copy link, and paste the link here.</p>
              <Field label="Photo link 1"><Input type="url" inputMode="url" name="photo1" placeholder="https://" defaultValue={r?.photoLinks[0]} /></Field>
              <Field label="Photo link 2"><Input type="url" inputMode="url" name="photo2" placeholder="https://" defaultValue={r?.photoLinks[1]} /></Field>
              <label className={choice}><input type="checkbox" name="photoConsent" defaultChecked={!!r?.photoLinks.length} className={checkbox} />The school holds written parental consent for every student shown.</label>
            </div>
          </details>
        </ActionForm>
      )}
    </Modal>
  );
}

/* ---------------------------------------------------------- evidence, lab */

export function EvidenceButton({ schoolId, requirementId, existing }: { schoolId: string; requirementId: string; existing?: EvidenceItemRecord }) {
  const today = useToday();
  const { state, run } = useWorkspace();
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
          <Field label="Date of the record"><Input type="date" name="evidenceOn" max={today} defaultValue={existing?.evidenceOn ?? today} /></Field>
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
  const today = useToday();
  const { state, run } = useWorkspace();
  const thisWeek = weekStart(today);
  const last = state.labLogs.filter((l) => l.schoolId === schoolId).sort((a, b) => b.weekStartsOn.localeCompare(a.weekStartsOn))[0];
  return (
    <Modal title="Record a lab week" description="Saving a week that already exists updates it." trigger={<Button size="sm">Record week</Button>}>
      {(close) => (
        <ActionForm submitLabel="Save week" onDone={close} onSubmit={(v) => run("saveLabWeek", { schoolId, weekStartsOn: v.text("week"), timetabled: v.number("timetabled"), used: v.number("used") })}>
          <Field label="Week starting (Monday)"><Input type="date" name="week" max={thisWeek} defaultValue={addPlainDays(thisWeek, last?.weekStartsOn === addPlainDays(thisWeek, -7) ? 0 : -7)} /></Field>
          {last && (
            <Button
              type="button" variant="secondary" size="sm"
              onClick={(e) => {
                const field = (name: string) => e.currentTarget.form?.elements.namedItem(name);
                for (const [name, value] of [["timetabled", last.timetabled], ["used", last.used]] as const) {
                  const el = field(name);
                  if (el instanceof HTMLInputElement) el.value = String(value);
                }
              }}
            >Copy last week ({last.used} of {last.timetabled})</Button>
          )}
          <div className="grid grid-cols-2 gap-4"><Field label="Timetabled periods"><Input type="number" name="timetabled" min={1} max={60} /></Field><Field label="Periods used"><Input type="number" name="used" min={0} max={60} /></Field></div>
        </ActionForm>
      )}
    </Modal>
  );
}

/* -------------------------------------------------------- readiness audit */

export function StartAuditButton({ schoolId, kind = "baseline" }: { schoolId: string; kind?: AuditKind }) {
  const today = useToday();
  const { run } = useWorkspace();
  const title = kind === "endline" ? "Start the March review" : "Start the readiness audit";
  return (
    <Modal title={title} description="The mentor and the school answer the questions together." trigger={<Button size="sm">{kind === "endline" ? "Start March review" : "Start audit"}</Button>}>
      {(close) => <ActionForm submitLabel="Start" onDone={close} onSubmit={(v) => run("startAudit", { schoolId, kind, visitOn: v.text("visitOn") })}><Field label="Visit date"><Input type="date" name="visitOn" defaultValue={today} /></Field></ActionForm>}
    </Modal>
  );
}

const ANSWERS = ["yes", "partly", "no"] as const;
type Answer = (typeof ANSWERS)[number];
const ANSWER_LABEL: Record<Answer, string> = { yes: "Yes", partly: "Partly", no: "No" };
type Given = { answer?: Answer; note: string };
const sameAnswer = (a: Given, b: Given) => a.answer === b.answer && a.note.trim() === b.note.trim();

/** One question. Yes saves at once. Partly and No save as soon as the short note is written. */
export function AuditQuestion({ schoolId, audit, question }: { schoolId: string; audit: AuditRecord; question: { id: string; text: string } }) {
  const { run } = useWorkspace();
  const row = audit.answers.find((a) => a.questionId === question.id);
  const given: Given = { answer: row?.answer, note: row?.note ?? "" };
  const [mine, setMine] = React.useState<Given>(given);
  /** The saved answer this person last saw. It goes with every save, so nobody overwrites a newer answer unknowingly. */
  const [seen, setSeen] = React.useState<Given>(given);
  const [status, setStatus] = React.useState<"idle" | "saving" | "failed">("idle");
  const [error, setError] = React.useState<string | null>(null);
  // A newer saved answer arrived. Show it, unless this person has something unsaved here.
  if (!sameAnswer(given, seen) && (sameAnswer(mine, seen) || sameAnswer(mine, given) || (status === "failed" && error?.includes("Someone else")))) {
    setSeen(given);
    setMine(given);
  }
  const save = (next: Given) => {
    if (!next.answer || (next.answer !== "yes" && !next.note.trim()) || status === "saving") return;
    if (sameAnswer(next, seen) && status !== "failed") return;
    setStatus("saving");
    setError(null);
    const answers = [{ questionId: question.id, answer: next.answer, note: next.note.trim(), seen: seen.answer ? { answer: seen.answer, note: seen.note } : null }];
    settle(run("saveAuditAnswers", { schoolId, kind: audit.kind, answers }), (o) => {
      setStatus(o.ok ? "idle" : "failed");
      setError(o.ok ? null : o.message);
      if (o.ok) setSeen(next);
    });
  };
  const change = (next: Given) => {
    setMine(next);
    if (status === "failed") {
      setStatus("idle");
      setError(null);
    }
  };
  const saved = !!seen.answer && sameAnswer(mine, seen);
  return (
    <fieldset className="space-y-3 py-4 first:pt-0 last:pb-0">
      <legend className="float-left mb-3 w-full text-sm font-medium text-ink">{question.text}</legend>
      <div className="clear-both grid grid-cols-3 gap-2 sm:max-w-md">
        {ANSWERS.map((a) => (
          <label key={a} className="flex min-h-12 cursor-pointer items-center justify-center rounded-md border border-border-strong bg-surface text-sm font-medium text-ink has-checked:border-primary has-checked:bg-primary has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary">
            <input type="radio" name={question.id} value={a} checked={mine.answer === a} onChange={() => { const next = { ...mine, answer: a }; change(next); save(next); }} className="sr-only" />{ANSWER_LABEL[a]}
          </label>
        ))}
      </div>
      {mine.answer && (mine.answer !== "yes" || mine.note) && (
        <Field label={mine.answer === "yes" ? "Note (optional)" : "Why? A short note is needed"}><Input value={mine.note} onChange={(e) => change({ ...mine, note: e.target.value })} onBlur={() => save(mine)} onKeyDown={(e) => { if (e.key === "Enter") save(mine); }} /></Field>
      )}
      <div aria-live="polite" className="flex min-h-5 flex-wrap items-center gap-2 text-xs text-ink-muted">
        {status === "saving" ? "Saving…"
          : status === "failed" ? <><span className="font-medium text-danger">{error?.includes("Someone else") ? error : `Not saved. ${error}`}</span>{!sameAnswer(mine, seen) && <button type="button" onClick={() => save(mine)} className="min-h-6 font-medium text-primary underline">Try again</button>}</>
          : saved ? "Saved" : mine.answer ? "Not saved yet. Add a note to save this answer." : ""}
      </div>
    </fieldset>
  );
}

export function LevelButton({ schoolId, kind, pillarNumber, level }: { schoolId: string; kind: AuditKind; pillarNumber: number; level: number }) {
  const { run } = useWorkspace();
  return (
    <Modal title={`Adjust level: ${PILLARS[pillarNumber - 1]?.name}`} description="The suggested level comes from the three answers. Changing an answer resets it." trigger={<Button size="sm" variant="ghost">Adjust level<span className="sr-only"> for {PILLARS[pillarNumber - 1]?.name}</span></Button>}>
      {(close) => <ActionForm submitLabel="Save level" onDone={close} onSubmit={(v) => run("setPillarLevel", { schoolId, kind, pillarNumber, level: ([1, 2, 3, 4] as const).find((n) => n === v.number("level")) ?? 1 })}><Field label="Level"><Select name="level" defaultValue={level}>{[1, 2, 3, 4].map((n) => <option key={n} value={n}>Level {n}</option>)}</Select></Field></ActionForm>}
    </Modal>
  );
}

export function AuditSummaryForm({ schoolId, audit }: { schoolId: string; audit: AuditRecord }) {
  const { run } = useWorkspace();
  return (
    <ActionForm
      submitLabel="Save gaps and surveys"
      submitVariant="secondary"
      onSubmit={(v) => {
        // A survey left completely blank is simply not entered yet.
        const surveys = SURVEY_PARTS.flatMap(({ key }) => {
          if (!v.text(`${key}-n`).trim() && !v.text(`${key}-s`).trim()) return [];
          const respondents = v.number(`${key}-n`);
          return [{ survey: key, respondents, averageScore: surveyAverage(respondents, v.number(`${key}-s`)) }];
        });
        const wrong = SURVEY_PARTS.find(({ key }) => surveys.some((s) => s.survey === key && !(s.averageScore >= 0 && s.averageScore <= 100)));
        if (wrong) return { ok: false, message: `${wrong.title}: the total points must be between 0 and ${SURVEY_POINTS} for each reply.` };
        return run("saveAuditSummary", { schoolId, kind: audit.kind, gaps: v.all("gap"), gapPillars: v.all("gapPillar").map(Number), surveys });
      }}
    >
      <fieldset className="space-y-3">
        <legend className="mb-2 text-sm font-medium text-ink">Top three gaps</legend>
        {[0, 1, 2].map((i) => (
          <div key={i} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_14rem]">
            <Input name="gap" aria-label={`Gap ${i + 1}`} placeholder={`Gap ${i + 1}`} defaultValue={audit.gaps[i]} />
            <Select name="gapPillar" aria-label={`Pillar of gap ${i + 1}`} defaultValue={audit.gapPillars?.[i] ?? 0}><option value={0}>Choose the pillar</option>{PILLARS.map((p) => <option key={p.number} value={p.number}>{p.number}. {p.shortName}</option>)}</Select>
          </div>
        ))}
      </fieldset>
      <fieldset className="space-y-4">
        <legend className="mb-2 text-sm font-medium text-ink">Survey totals</legend>
        <p className="text-xs text-ink-muted">Add up the points of all sheets: Yes 2, Partly 1, No 0. Enter totals only, never names. At least 5 replies are needed. <Link href={`/school/${schoolId}/audit/surveys`} className="font-medium text-primary underline">Print the surveys</Link></p>
        {SURVEY_PARTS.map(({ key, title }) => {
          const s = audit.surveys.find((x) => x.survey === key);
          return (
            <div key={key} role="group" aria-label={title}>
              <p className="mb-1.5 text-sm text-ink">{key === "teacher_ai" ? "Teachers" : "Students"}: {title}{s && <span className="text-ink-muted"> ({Math.round(s.averageScore)}%)</span>}</p>
              <div className="grid grid-cols-2 gap-3"><Field label="Replies"><Input type="number" min={0} name={`${key}-n`} defaultValue={s?.respondents} /></Field><Field label="Total points"><Input type="number" min={0} name={`${key}-s`} defaultValue={s && surveyTotal(s.respondents, s.averageScore)} /></Field></div>
            </div>
          );
        })}
      </fieldset>
    </ActionForm>
  );
}

/* ------------------------------------------------------ plan and calendar */

export function PlanForm({ schoolId, plan }: { schoolId: string; plan: AnnualPlanRecord }) {
  const { run } = useWorkspace();
  return (
    <ActionForm
      submitLabel="Save goals and targets"
      onSubmit={(v) => run("savePlan", {
        schoolId, goals: v.all("goal"), submit: false,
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

const KINDS = ["holiday", "exam", "practical", "event"] as const satisfies readonly BlockedDateRecord["kind"][];

export function BlockDatesButton({ school }: { school: SchoolRecord }) {
  const { run } = useWorkspace();
  return (
    <Modal title="Block dates" description="Activities on blocked dates need a written reason." trigger={<Button size="sm" variant="secondary">Block dates</Button>}>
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

/* ------------------------------------------------------------- indicators */

export function IndicatorsButton({ schoolId }: { schoolId: string }) {
  const { state, run } = useWorkspace();
  const rows = state.indicators.filter((i) => i.schoolId === schoolId).sort((a, b) => b.quarter.localeCompare(a.quarter));
  const latest = rows[0];
  const input = (v: { number: (n: string) => number }): CommandInput<"confirmIndicators"> => ({ schoolId, certifiedTeachers: v.number("certified"), testedPrototypes: v.number("prototypes") });
  return (
    <Modal title={`Confirm counts for ${QUARTER_LABELS[currentQuarter(state)]}`} description="Totals since April. They feed the live scorecard and are not covered by activity reports." trigger={<Button size="sm" variant="secondary">Confirm counts</Button>}>
      {(close) => (
        <ActionForm submitLabel="Confirm counts" onDone={close} onSubmit={(v) => run("confirmIndicators", input(v))}>
          <Field label="Teachers certified"><Input type="number" min={0} name="certified" defaultValue={latest?.certifiedTeachers} /></Field>
          <Field label="Student prototypes tested"><Input type="number" min={0} name="prototypes" defaultValue={latest?.testedPrototypes} /></Field>
        </ActionForm>
      )}
    </Modal>
  );
}
