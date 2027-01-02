"use client";

import * as React from "react";
import { CheckCircle2, ChevronDown, Circle, Clock } from "lucide-react";
import { ActionButton, ActionForm, ConfirmButton, Field, Muted, Section } from "@/components/shared/kit";
import { PageHeader } from "@/components/shared/page-header";
import { PillarMark } from "@/components/shared/pillar-mark";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { SchoolFields, readSchoolFields } from "@/features/schools/components/school-fields";
import { ClassSections } from "@/features/team/components/class-sections";
import { MEETING_DAYS } from "@/features/team/types";
import { can } from "@/lib/auth/permissions";
import { PILLARS } from "@/lib/constants/pillars";
import { formatDisplayDate } from "@/lib/dates";
import { schoolStaff } from "@/lib/workspace/selectors";
import { STUDENT_CLUBS, isSetupReady, officeSteps, setupSteps, type SetupStepKey } from "@/lib/workspace/setup";
import type { SchoolRecord } from "@/lib/workspace/types";
import { cn } from "@/lib/utils";
import { useWorkspace } from "./context";
import { JoiningList, StartHere } from "./induction";
import { InvitationTable, InvitePerson, InviteTeachers } from "./people";
import { teamActions } from "./school-team";

function Details({ school }: { school: SchoolRecord }) {
  const { run } = useWorkspace();
  if (school.status !== "onboarding") return <Muted>Setup is complete. Ask FTSI to correct the school details.</Muted>;
  return (
    <ActionForm submitLabel="Save details" onSubmit={(v) => run("updateSchool", { schoolId: school.id, ...readSchoolFields(v) })}>
      <SchoolFields school={school} />
    </ActionForm>
  );
}

function Leads({ school }: { school: SchoolRecord }) {
  const { state, run } = useWorkspace();
  const staff = schoolStaff(state, school.id);
  const lead = (n: number) => school.pillarLeads.find((l) => l.pillarNumber === n)?.userId ?? "";
  return (
    <div className="space-y-4">
      <Muted>One person can lead at most two pillars. Only people who have joined appear here.</Muted>
      {PILLARS.map((p) => (
        <ActionForm key={`${p.number}-${lead(p.number)}`} submitLabel="Save" submitVariant="secondary" onSubmit={(v) => run("setPillarLead", { schoolId: school.id, pillarNumber: p.number, userId: v.text("userId") || null })}
          footer={<></>}>
          <div className="grid items-center gap-2 sm:grid-cols-[minmax(0,1fr)_16rem]">
            <PillarMark number={p.number} className="text-sm font-medium" />
            <Select name="userId" aria-label={`Lead for ${p.name}`} defaultValue={lead(p.number)} onChange={(e) => e.currentTarget.form?.requestSubmit()}>
              <option value="">Not chosen</option>
              {staff.map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}
            </Select>
          </div>
        </ActionForm>
      ))}
    </div>
  );
}

function Clubs({ school }: { school: SchoolRecord }) {
  const { state, run } = useWorkspace();
  const staff = schoolStaff(state, school.id);
  const missing = STUDENT_CLUBS.filter((name) => !school.clubChapters.some((c) => c.name === name));
  return (
    <div className="space-y-4">
      <Muted>Record the club and its teacher only, never its student members.</Muted>
      {school.clubChapters.length > 0 && (
        <ul className="divide-y divide-border rounded-md border border-border">
          {school.clubChapters.map((c) => <li key={c.id} className="px-3 py-2.5 text-sm"><p className="font-medium text-ink">{c.name}</p><p className="text-xs text-ink-muted">{staff.find((u) => u.id === c.teacherChampionId)?.fullName ?? "No champion yet"}. Meets on {c.meetingDay || "a day to be chosen"}.</p></li>)}
        </ul>
      )}
      {missing[0] && (
        <ActionForm key={missing[0]} submitLabel="Add club" onSubmit={(v) => run("saveClub", { schoolId: school.id, id: null, name: v.text("name"), championId: v.text("championId"), meetingDay: v.text("day") })}>
          <Field label="Club"><Select name="name">{missing.map((n) => <option key={n}>{n}</option>)}</Select></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Teacher champion"><Select name="championId">{staff.map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}</Select></Field>
            <Field label="Meeting day"><Select name="day">{MEETING_DAYS.map((d) => <option key={d}>{d}</option>)}</Select></Field>
          </div>
        </ActionForm>
      )}
    </div>
  );
}

function Dates({ school }: { school: SchoolRecord }) {
  const { state, run } = useWorkspace();
  const rows = state.blockedDates.filter((b) => b.schoolId === school.id).sort((a, b) => a.startsOn.localeCompare(b.startsOn));
  return (
    <div className="space-y-4">
      {rows.length > 0 && (
        <ul className="divide-y divide-border rounded-md border border-border">
          {rows.map((b) => (
            <li key={b.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
              <div><p className="font-medium text-ink">{b.label}</p><p className="text-xs text-ink-muted">{formatDisplayDate(b.startsOn)} to {formatDisplayDate(b.endsOn)}</p></div>
              <ConfirmButton label="Remove" title={`Remove ${b.label}?`} onConfirm={() => run("removeBlockedDate", { id: b.id })} />
            </li>
          ))}
        </ul>
      )}
      <ActionForm key={rows.length} submitLabel="Add dates" onSubmit={(v) => run("addBlockedDate", { schoolId: school.id, startsOn: v.text("startsOn"), endsOn: v.text("endsOn") || v.text("startsOn"), kind: v.text("kind") === "holiday" ? "holiday" : v.text("kind") === "practical" ? "practical" : "exam", label: v.text("label") })}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Kind"><Select name="kind"><option value="exam">Exam</option><option value="practical">Practical exam</option><option value="holiday">Holiday</option></Select></Field>
          <Field label="Name" hint="For example, Half-yearly exams."><Input name="label" /></Field>
          <Field label="First day"><Input name="startsOn" type="date" min={school.sessionStartsOn} max={school.sessionEndsOn} /></Field>
          <Field label="Last day" hint="Leave blank for one day."><Input name="endsOn" type="date" min={school.sessionStartsOn} max={school.sessionEndsOn} /></Field>
        </div>
      </ActionForm>
    </div>
  );
}

function StepBody({ step, school }: { step: SetupStepKey; school: SchoolRecord }) {
  const { run, session } = useWorkspace();
  switch (step) {
    case "details": return <Details school={school} />;
    case "classes": return <ClassSections schoolId={school.id} classes={school.classSections.map((c) => ({ id: c.id, grade: c.grade, section: c.section, girls: c.girlsCount, boys: c.boysCount }))} canEdit actions={teamActions(run)} />;
    case "teachers":
      return (
        <div className="space-y-4">
          {session.role === "coordinator"
            ? <div className="flex flex-wrap gap-2"><InviteTeachers schoolId={school.id} /><InvitePerson schoolId={school.id} label="Invite one person" /></div>
            : <Muted>Your Coordinator invites the teachers.</Muted>}
          <InvitationTable schoolId={school.id} />
        </div>
      );
    case "leads": return <Leads school={school} />;
    case "clubs": return <Clubs school={school} />;
    case "dates": return <Dates school={school} />;
    case "launch":
      return (
        <ActionForm key={school.launchOn} submitLabel="Save date" onSubmit={(v) => run("setLaunchDate", { schoolId: school.id, launchOn: v.text("launchOn") })}>
          <Field label="Launch meeting date" hint={`A day in the ${school.sessionLabel} session.`}><Input name="launchOn" type="date" defaultValue={school.launchOn} min={school.sessionStartsOn} max={school.sessionEndsOn} /></Field>
        </ActionForm>
      );
    case "privacy":
      return (
        <div className="space-y-4">
          <ul className="list-disc space-y-1 pl-5 text-sm text-ink">
            <li>We enter totals only, never student names, contacts or marks of one student.</li>
            <li>Photos and videos stay in the school&apos;s own storage. We add a link only when parents have agreed in writing.</li>
            <li>Lists with student names stay at school.</li>
          </ul>
          {school.onboardingItems.some((i) => i.key === "policy_acknowledged" && i.status !== "completed") && <div className="flex justify-end"><ActionButton onAction={() => run("acknowledgePolicy", { schoolId: school.id })}>We agree</ActionButton></div>}
        </div>
      );
  }
}

/** The school's first setup. One step is open at a time, and everything is saved as it is entered. */
export function SchoolSetup({ schoolId }: { schoolId: string }) {
  const { state, session } = useWorkspace();
  const school = state.schools.find((s) => s.id === schoolId);
  // Set once, so finishing a step never closes it while the person is still adding to it.
  const [open, setOpen] = React.useState<SetupStepKey | null>(() => {
    const steps = school ? setupSteps(state, school) : [];
    return (steps.find((s) => !s.isDone && s.isRequired) ?? steps.find((s) => !s.isDone))?.key ?? null;
  });
  if (!school) return null;
  const steps = setupSteps(state, school);
  const office = officeSteps(state, school);
  const done = steps.filter((s) => s.isDone).length;
  const mayEdit = can(session.role, "team.manage") && ["onboarding", "active"].includes(school.status);
  return (
    <div className="max-w-3xl space-y-5">
      <PageHeader title="Set up your school" description={`${done} of ${steps.length} steps done. Everything is saved, so you can stop and come back.`} />
      {school.status === "onboarding" && isSetupReady(school) && (
        <p role="status" className="rounded-md border border-success/25 bg-success-soft px-4 py-3 text-sm text-ink">Every compulsory step is complete. FTSI will now activate your school. You can still finish the other steps.</p>
      )}
      <StartHere schoolId={schoolId} />
      <ol className="space-y-3">
        {steps.map((s, i) => {
          const isOpen = open === s.key;
          return (
            <li key={s.key} className="min-w-0 rounded-lg border border-border bg-surface">
              <button type="button" aria-expanded={isOpen} aria-controls={`setup-${s.key}`} onClick={() => setOpen(isOpen ? null : s.key)} className="flex w-full items-center gap-3 px-4 py-3.5 text-left">
                {s.isDone ? <CheckCircle2 className="h-5 w-5 shrink-0 text-success" aria-hidden /> : <Circle className="h-5 w-5 shrink-0 text-ink-subtle" aria-hidden />}
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-ink">{i + 1}. {s.title}<span className="sr-only">, {s.isDone ? "done" : "not done"}</span></span>
                  <span className="block text-xs text-ink-muted">{s.detail}</span>
                  {!s.isDone && <span className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-muted"><Badge variant={s.isRequired ? "attention" : "neutral"}>{s.isRequired ? "Compulsory" : "Recommended"}</Badge>{s.who}</span>}
                </span>
                <ChevronDown className={cn("h-4 w-4 shrink-0 text-ink-muted transition-transform", isOpen && "rotate-180")} aria-hidden />
              </button>
              {isOpen && <div id={`setup-${s.key}`} className="border-t border-border p-4">{mayEdit ? <StepBody step={s.key} school={school} /> : <Muted>{s.who} can change this.</Muted>}</div>}
            </li>
          );
        })}
      </ol>
      <JoiningList school={school} />
      <Section title="FTSI's part" description="You do not need to do anything here.">
        <ul className="divide-y divide-border">
          {office.map((s) => (
            <li key={s.key} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
              {s.isDone ? <CheckCircle2 className="h-5 w-5 shrink-0 text-success" aria-hidden /> : <Clock className="h-5 w-5 shrink-0 text-ink-subtle" aria-hidden />}
              <div><p className="text-sm text-ink">{s.title}</p><p className="text-xs text-ink-muted">{s.detail}</p></div>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}
