"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Facts, Field, Values } from "@/components/shared/kit";
import { StepForm } from "@/components/shared/step-form";
import { Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { addPlainDays, formatDisplayDate } from "@/lib/dates";
import type { Reply } from "@/lib/outcome";
import { newId } from "@/lib/utils";
import { BOARDS } from "@/features/schools/components/school-fields";
import { PILLARS } from "@/lib/constants/pillars";
import { ANSWERS, INITIATIVES, INNOVATION_LAB, INTERNET, SCHOOL_CATEGORIES, STUDENT_GROUPS, SURVEY, keysOf } from "../options";
import { AUDIT_WINDOW_DAYS, registrationSchema } from "../schema";
import { referenceOf, type RegistrationInput, type RegistrationSubmission, type SchoolProfile } from "../types";
import { ProfileFacilities, ProfileSchool, ProfileSurvey, ProfileWishes } from "./profile-facts";

const DRAFT = "register";
const CLASSES = Array.from({ length: 12 }, (_, i) => i + 1);

/** An optional number: blank is null, and anything else must pass the rules. */
const optional = (v: Values, name: string) => (v.text(name).trim() === "" ? null : v.number(name));
const fromKeys = <K extends string, T>(keys: K[], value: (key: K) => T) => Object.fromEntries(keys.map((k) => [k, value(k)])) as Record<K, T>;

/** The choices are checked by the form's rules before they are used, so an empty one is refused there. */
const readProfile = (v: Values) => ({
  address: v.text("address"), pinCode: v.text("pinCode"), website: v.text("website"), schoolEmail: v.text("schoolEmail"), schoolPhone: v.text("schoolPhone"), category: v.text("category"),
  affiliationNo: v.text("affiliationNo"), medium: v.text("medium"), establishedYear: optional(v, "establishedYear"),
  nonTeachingCount: v.number("nonTeachingCount"), sectionCount: v.number("sectionCount"), studentGroups: fromKeys(keysOf(STUDENT_GROUPS), (k) => optional(v, `group_${k}`)),
  computerLabs: v.number("computerLabs"), scienceLabs: v.number("scienceLabs"), smartClassrooms: v.number("smartClassrooms"), internet: v.text("internet"), innovationLab: v.text("innovationLab"),
  digitalTools: v.text("digitalTools"), otherFacilities: v.text("otherFacilities"),
  initiatives: v.all("initiatives"), pillars: v.all("pillars").map(Number), topPillar: v.number("topPillar"), expectations: v.text("expectations"),
  survey: fromKeys(keysOf(SURVEY), (k) => v.text(`survey_${k}`)), improve: v.text("improve"),
}) as SchoolProfile;

const read = (v: Values): RegistrationInput => ({
  schoolName: v.text("schoolName"), board: v.text("board"), city: v.text("city"), state: v.text("state"), udiseCode: v.text("udiseCode"),
  lowestClass: v.number("lowestClass"), highestClass: v.number("highestClass"), studentCount: v.number("studentCount"), teacherCount: v.number("teacherCount"),
  principalName: v.text("principalName"), principalEmail: v.text("principalEmail"), coordinatorName: v.text("coordinatorName"),
  coordinatorEmail: v.text("coordinatorEmail"), coordinatorPhone: v.text("coordinatorPhone"), principalAgrees: v.checked("principalAgrees"),
  auditDate1: v.text("auditDate1"), auditDate2: v.text("auditDate2"), note: v.text("note"), profile: readProfile(v),
});

/** Shows what has been typed so far, straight from the form around it. */
function Review({ isComplete }: { isComplete: (d: RegistrationInput) => boolean }) {
  const root = React.useRef<HTMLDivElement>(null);
  const [d, setD] = React.useState<RegistrationInput | null>(null);
  React.useEffect(() => {
    const form = root.current?.closest("form");
    if (!form) return;
    const update = () => setD(read(new Values(new FormData(form))));
    update();
    form.addEventListener("input", update);
    form.addEventListener("change", update);
    return () => {
      form.removeEventListener("input", update);
      form.removeEventListener("change", update);
    };
  }, []);
  // The answers arrive step by step, so the parts with choices wait until every step has passed.
  const ready = d && isComplete(d);
  return (
    <div ref={root} className="space-y-5">
      <p className="text-sm text-ink-muted">Check your details. Use Back to change anything.</p>
      {d && (
        <>
          <section className="space-y-2"><h3 className="text-sm font-semibold text-ink">School</h3>
            <Facts items={[["Name", d.schoolName], ["Board", d.board], ["Location", `${d.city}, ${d.state}`], ["UDISE code", d.udiseCode || "Not given"], ["Classes", `${d.lowestClass} to ${d.highestClass}`], ["Students and teachers", `${d.studentCount} and ${d.teacherCount}`]]} />
            {ready && <ProfileSchool profile={d.profile} />}
          </section>
          {ready && (
            <>
              <section className="space-y-2 border-t border-border pt-4"><h3 className="text-sm font-semibold text-ink">Facilities</h3><ProfileFacilities profile={d.profile} /></section>
              <section className="space-y-2 border-t border-border pt-4"><h3 className="text-sm font-semibold text-ink">What you want from FTSI</h3><ProfileWishes profile={d.profile} /></section>
              <section className="space-y-2 border-t border-border pt-4"><h3 className="text-sm font-semibold text-ink">Short survey</h3><ProfileSurvey profile={d.profile} /></section>
            </>
          )}
          <section className="space-y-2 border-t border-border pt-4"><h3 className="text-sm font-semibold text-ink">People</h3>
            <Facts items={[["Principal", d.principalName], ["Principal's email", d.principalEmail], ["Coordinator", d.coordinatorName], ["Coordinator's email", d.coordinatorEmail], ["Coordinator's phone", d.coordinatorPhone]]} />
          </section>
          <section className="space-y-2 border-t border-border pt-4"><h3 className="text-sm font-semibold text-ink">Audit</h3>
            <Facts items={[["First choice", formatDisplayDate(d.auditDate1)], ["Second choice", formatDisplayDate(d.auditDate2)], ["Note", d.note]]} />
          </section>
        </>
      )}
    </div>
  );
}

/** One question with its answers side by side. The whole box is the touch target. */
function Choices({ name, question, options }: { name: string; question: string; options: Record<string, string> }) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium text-ink">{question}</legend>
      <div className="grid grid-cols-3 gap-2">
        {Object.entries(options).map(([value, label]) => (
          <label key={value} className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-md border border-border px-2 text-sm text-ink has-[:checked]:border-primary has-[:checked]:bg-primary-soft has-[:checked]:font-medium">
            <input type="radio" name={name} value={value} className="h-4 w-4 shrink-0 accent-primary" />{label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Ticks({ name, legend, hint, options }: { name: string; legend: string; hint?: string; options: Array<[value: string, label: string]> }) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium text-ink">{legend}</legend>
      {hint && <p className="text-xs text-ink-muted">{hint}</p>}
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map(([value, label]) => (
          <label key={value} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md border border-border px-3 py-2 text-sm text-ink has-[:checked]:border-primary has-[:checked]:bg-primary-soft">
            <input type="checkbox" name={name} value={value} className="h-5 w-5 shrink-0 accent-primary" />{label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const Options = ({ items }: { items: Record<string, string> }) => <><option value="">Choose</option>{Object.entries(items).map(([k, label]) => <option key={k} value={k}>{label}</option>)}</>;

export function RegisterForm({ today, submit }: { today: string; submit: (input: RegistrationSubmission) => Reply }) {
  const router = useRouter();
  const [id] = React.useState(newId);
  const { steps, full } = React.useMemo(() => registrationSchema(today), [today]);
  const isComplete = React.useCallback((d: RegistrationInput) => full.safeParse(d).success, [full]);
  const check = (step: keyof typeof steps) => (v: Values) => {
    const result = steps[step].safeParse(read(v));
    return result.success ? null : result.error.issues[0]?.message ?? "Please check this step.";
  };
  const dates = { type: "date", min: addPlainDays(today, 1), max: addPlainDays(today, AUDIT_WINDOW_DAYS) };
  return (
    <StepForm
      draftKey={DRAFT}
      submitLabel="Send registration"
      onDone={() => router.push(`/register/done?ref=${referenceOf(id)}`)}
      onSubmit={(v) => submit({ ...read(v), id, trap: v.text("company_fax") })}
      steps={[
        {
          title: "School",
          check: check("school"),
          content: (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Official school name" className="sm:col-span-2"><Input name="schoolName" autoComplete="organization" /></Field>
              <Field label="Board"><Select name="board">{BOARDS.map((b) => <option key={b}>{b}</option>)}</Select></Field>
              <Field label="School category"><Select name="category"><Options items={SCHOOL_CATEGORIES} /></Select></Field>
              <Field label="Address" className="sm:col-span-2"><Input name="address" autoComplete="street-address" /></Field>
              <Field label="City"><Input name="city" autoComplete="address-level2" /></Field>
              <Field label="State"><Input name="state" autoComplete="address-level1" /></Field>
              <Field label="PIN code"><Input name="pinCode" inputMode="numeric" maxLength={6} autoComplete="postal-code" /></Field>
              <Field label="School phone"><Input name="schoolPhone" type="tel" autoComplete="off" /></Field>
              <Field label="School email"><Input name="schoolEmail" type="email" autoComplete="off" /></Field>
              <Field label="Website (optional)"><Input name="website" type="url" placeholder="https://" autoComplete="url" /></Field>
              <Field label="UDISE code (optional)" hint="11 digits, if you have it to hand."><Input name="udiseCode" inputMode="numeric" maxLength={11} autoComplete="off" /></Field>
              {/* Hidden from people and from screen readers. A filled value means an automatic tool. */}
              <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden"><label>Leave this empty<input name="company_fax" tabIndex={-1} autoComplete="off" /></label></div>
            </div>
          ),
        },
        {
          title: "Classes and staff",
          check: check("strength"),
          content: (
            <div className="grid grid-cols-2 gap-4">
              <Field label="Lowest class"><Select name="lowestClass" defaultValue="1">{CLASSES.map((c) => <option key={c}>{c}</option>)}</Select></Field>
              <Field label="Highest class"><Select name="highestClass" defaultValue="12">{CLASSES.map((c) => <option key={c}>{c}</option>)}</Select></Field>
              <Field label="Students, roughly"><Input name="studentCount" type="number" inputMode="numeric" min={1} /></Field>
              <Field label="Sections in total"><Input name="sectionCount" type="number" inputMode="numeric" min={0} /></Field>
              <Field label="Teachers, roughly"><Input name="teacherCount" type="number" inputMode="numeric" min={1} /></Field>
              <Field label="Other staff, roughly"><Input name="nonTeachingCount" type="number" inputMode="numeric" min={0} /></Field>
              <Field label="Medium of instruction" className="col-span-2 sm:col-span-1"><Input name="medium" placeholder="English" autoComplete="off" /></Field>
              <Field label="Affiliation number (optional)" className="col-span-2 sm:col-span-1"><Input name="affiliationNo" autoComplete="off" /></Field>
              <Field label="Year the school started (optional)" className="col-span-2 sm:col-span-1"><Input name="establishedYear" type="number" inputMode="numeric" min={1700} /></Field>
              <fieldset className="col-span-2 space-y-3 border-t border-border pt-4">
                <legend className="sr-only">Students in each group</legend>
                <p className="text-sm text-ink-muted">If you know it, how many students are in each group? Totals only.</p>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  {keysOf(STUDENT_GROUPS).map((k) => <Field key={k} label={STUDENT_GROUPS[k]}><Input name={`group_${k}`} type="number" inputMode="numeric" min={0} /></Field>)}
                </div>
              </fieldset>
            </div>
          ),
        },
        {
          title: "Facilities",
          check: check("facilities"),
          content: (
            <>
              <p className="text-sm text-ink-muted">Every school can join, whatever it has today. Enter 0 where there is none.</p>
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Computer labs"><Input name="computerLabs" type="number" inputMode="numeric" min={0} /></Field>
                <Field label="Science labs"><Input name="scienceLabs" type="number" inputMode="numeric" min={0} /></Field>
                <Field label="Smart classrooms"><Input name="smartClassrooms" type="number" inputMode="numeric" min={0} /></Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Where is there internet?"><Select name="internet"><Options items={INTERNET} /></Select></Field>
                <Field label="Is there a robotics or innovation lab?"><Select name="innovationLab"><Options items={INNOVATION_LAB} /></Select></Field>
              </div>
              <Field label="Digital learning tools you use (optional)" hint="For example, a learning app or an online classroom."><Input name="digitalTools" autoComplete="off" /></Field>
              <Field label="Other facilities (optional)"><Input name="otherFacilities" autoComplete="off" /></Field>
            </>
          ),
        },
        {
          title: "What you want from FTSI",
          check: check("wishes"),
          content: (
            <>
              <Ticks name="initiatives" legend="What does your school already do?" hint="Leave all of them empty if you have not started." options={Object.entries(INITIATIVES)} />
              <Ticks name="pillars" legend="Which FTSI pillars do you want to take part in?" hint="Choose one or more. You can change this later with FTSI." options={PILLARS.map((p) => [String(p.number), `${p.number}. ${p.name}`])} />
              <Field label="Which one matters most to you?"><Select name="topPillar"><option value="">Choose</option>{PILLARS.map((p) => <option key={p.number} value={p.number}>{p.number}. {p.name}</option>)}</Select></Field>
              <Field label="What do you expect from FTSI? (optional)" hint="Do not enter student names or contact details."><Textarea name="expectations" /></Field>
            </>
          ),
        },
        {
          title: "Short survey",
          check: check("survey"),
          content: (
            <>
              <p className="text-sm text-ink-muted">Seven quick questions help FTSI prepare. There are no wrong answers and no score. The full readiness audit comes after you join.</p>
              {keysOf(SURVEY).map((k) => <Choices key={k} name={`survey_${k}`} question={SURVEY[k].question} options={ANSWERS} />)}
              <Field label="What would you like to improve first?"><Textarea name="improve" /></Field>
            </>
          ),
        },
        {
          title: "People",
          check: check("people"),
          content: (
            <>
              <p className="text-sm text-ink-muted">The Coordinator is the teacher or vice principal who will run the FTSI year at your school.</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Principal's name"><Input name="principalName" autoComplete="off" /></Field>
                <Field label="Principal's work email"><Input name="principalEmail" type="email" autoComplete="off" /></Field>
                <Field label="Coordinator's name"><Input name="coordinatorName" autoComplete="off" /></Field>
                <Field label="Coordinator's work email"><Input name="coordinatorEmail" type="email" autoComplete="off" /></Field>
                <Field label="Coordinator's work phone"><Input name="coordinatorPhone" type="tel" autoComplete="off" /></Field>
              </div>
              <label className="flex min-h-11 items-start gap-3 rounded-md border border-border bg-surface-subtle p-3.5 text-sm text-ink">
                <input type="checkbox" name="principalAgrees" className="mt-0.5 h-5 w-5 shrink-0 accent-primary" />
                The Principal knows about this registration and agrees to it.
              </label>
              <p className="text-xs text-ink-muted">FTSI uses these details to contact your school about this registration.</p>
            </>
          ),
        },
        {
          title: "Audit",
          check: check("audit"),
          content: (
            <>
              <p className="text-sm text-ink-muted">The year starts with a readiness audit. Give two dates that suit your school. FTSI will confirm the date with you.</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="First choice"><Input name="auditDate1" {...dates} /></Field>
                <Field label="Second choice"><Input name="auditDate2" {...dates} /></Field>
              </div>
              <Field label="Anything we should know? (optional)" hint="Do not enter student names or contact details."><Textarea name="note" /></Field>
            </>
          ),
        },
        { title: "Review", content: <Review isComplete={isComplete} /> },
      ]}
    />
  );
}
