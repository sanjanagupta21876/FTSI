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
import { AUDIT_WINDOW_DAYS, registrationSchema } from "../schema";
import { referenceOf, type RegistrationInput, type RegistrationSubmission } from "../types";

const DRAFT = "register";
const CLASSES = Array.from({ length: 12 }, (_, i) => i + 1);

const read = (v: Values): RegistrationInput => ({
  schoolName: v.text("schoolName"), board: v.text("board"), city: v.text("city"), state: v.text("state"), udiseCode: v.text("udiseCode"),
  lowestClass: v.number("lowestClass"), highestClass: v.number("highestClass"), studentCount: v.number("studentCount"), teacherCount: v.number("teacherCount"),
  principalName: v.text("principalName"), principalEmail: v.text("principalEmail"), coordinatorName: v.text("coordinatorName"),
  coordinatorEmail: v.text("coordinatorEmail"), coordinatorPhone: v.text("coordinatorPhone"), principalAgrees: v.checked("principalAgrees"),
  auditDate1: v.text("auditDate1"), auditDate2: v.text("auditDate2"), note: v.text("note"),
});

/** Shows what has been typed so far, straight from the form around it. */
function Review() {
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
  return (
    <div ref={root} className="space-y-5">
      <p className="text-sm text-ink-muted">Check your details. Use Back to change anything.</p>
      {d && (
        <>
          <section className="space-y-2"><h3 className="text-sm font-semibold text-ink">School</h3>
            <Facts items={[["Name", d.schoolName], ["Board", d.board], ["Location", `${d.city}, ${d.state}`], ["UDISE code", d.udiseCode || "Not given"], ["Classes", `${d.lowestClass} to ${d.highestClass}`], ["Students and teachers", `${d.studentCount} and ${d.teacherCount}`]]} />
          </section>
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

export function RegisterForm({ today, submit }: { today: string; submit: (input: RegistrationSubmission) => Reply }) {
  const router = useRouter();
  const [id] = React.useState(newId);
  const { steps } = React.useMemo(() => registrationSchema(today), [today]);
  const check = (step: 0 | 1 | 2) => (v: Values) => {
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
          check: check(0),
          content: (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="School name" className="sm:col-span-2"><Input name="schoolName" autoComplete="organization" /></Field>
              <Field label="Board"><Select name="board">{BOARDS.map((b) => <option key={b}>{b}</option>)}</Select></Field>
              <Field label="UDISE code (optional)" hint="11 digits, if you have it to hand."><Input name="udiseCode" inputMode="numeric" maxLength={11} autoComplete="off" /></Field>
              <Field label="City"><Input name="city" autoComplete="address-level2" /></Field>
              <Field label="State"><Input name="state" autoComplete="address-level1" /></Field>
              <div className="grid grid-cols-2 gap-4 sm:col-span-2">
                <Field label="Lowest class"><Select name="lowestClass" defaultValue="1">{CLASSES.map((c) => <option key={c}>{c}</option>)}</Select></Field>
                <Field label="Highest class"><Select name="highestClass" defaultValue="12">{CLASSES.map((c) => <option key={c}>{c}</option>)}</Select></Field>
                <Field label="Students, roughly"><Input name="studentCount" type="number" inputMode="numeric" min={1} /></Field>
                <Field label="Teachers, roughly"><Input name="teacherCount" type="number" inputMode="numeric" min={1} /></Field>
              </div>
              {/* Hidden from people and from screen readers. A filled value means an automatic tool. */}
              <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden"><label>Leave this empty<input name="company_fax" tabIndex={-1} autoComplete="off" /></label></div>
            </div>
          ),
        },
        {
          title: "People",
          check: check(1),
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
          check: check(2),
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
        { title: "Review", content: <Review /> },
      ]}
    />
  );
}
