"use client";

import { ActionForm, BandLabel, BarList, Facts, Field, PageSkeleton, ReasonButton, Section, StatRow, announce } from "@/components/shared/kit";
import { PageHeader } from "@/components/shared/page-header";
import { PillarMark } from "@/components/shared/pillar-mark";
import { StageBar } from "@/components/shared/stage-bar";
import { EmptyState, NoPermissionState } from "@/components/shared/states";
import { StatusLabel } from "@/components/shared/status-label";
import { StepForm } from "@/components/shared/step-form";
import { TaskList } from "@/components/shared/task-list";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Table, Td } from "@/components/ui/table";
import { Tabs } from "@/components/ui/tabs";
import { IMPLEMENTATION_STAGES, PILLARS } from "@/lib/constants/pillars";

const here = "/demo/styles";
const stages = IMPLEMENTATION_STAGES.map((s, i) => ({ key: s.key, status: i < 3 ? ("done" as const) : i === 3 ? ("current" as const) : ("upcoming" as const), detail: i < 3 ? "Complete" : "Not started" }));
const rows = [["AI lesson plan", "Kavita Menon", "report_due"], ["Lab timetable check", "Nikhil Verma", "approved"]] as const;

export function StyleGuide() {
  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <PageHeader title="Style guide" description="Every shared component, in its normal, empty, loading and error states." />

      <Section title="Buttons" description="One primary button on each screen.">
        <div className="flex flex-wrap items-center gap-2">
          <Button>Primary</Button><Button variant="accent">On a dark ground</Button><Button variant="secondary">Secondary</Button><Button variant="ghost">Quiet</Button><Button variant="destructive">Remove</Button><Button disabled>Not available</Button>
        </div>
      </Section>

      <Section title="Pillars" description="The colour helps. The icon and name carry the meaning.">
        <ul className="grid gap-2 sm:grid-cols-2">{PILLARS.map((p) => <li key={p.number}><PillarMark number={p.number} showNumber /></li>)}<li><PillarMark number={null} /></li></ul>
      </Section>

      <Section title="Task list">
        <TaskList empty="" items={[
          { id: "1", title: "Submit report: AI lesson", detail: "Report due", href: here, dueOn: "2026-12-24", overdue: true, action: "Report" },
          { id: "2", title: "Finish draft: Lab session", detail: "Draft", href: here, dueOn: "2027-01-06" },
        ]} />
      </Section>
      <Section title="Task list, empty"><TaskList items={[]} empty="Nothing is waiting for you. A good next step is to plan an activity." /></Section>

      <StageBar stages={stages} />

      <StatRow items={[{ label: "Normal", value: 12, detail: "With a detail line" }, { label: "Needs attention", value: 3, tone: "attention" }, { label: "Overdue", value: 2, tone: "danger" }]} />

      <Section title="List: a table on laptops, cards on phones" flush>
        <Table caption="Example" head={["Activity", "Owner", "Status", { label: "Action", right: true }]}>
          {rows.map(([title, owner, status]) => <tr key={title}><Td className="font-medium text-ink">{title}</Td><Td>{owner}</Td><Td><StatusLabel status={status} /></Td><Td right><Button size="sm" variant="secondary">Open</Button></Td></tr>)}
        </Table>
      </Section>
      <Section title="List, empty" flush><Table caption="Empty example" head={["Activity"]} empty="No activities yet.">{[]}</Table></Section>

      <Section title="Tabs">
        <Tabs label="Example tabs" items={[{ value: "a", label: "To do", count: 2, content: <p className="text-sm">First tab.</p> }, { value: "b", label: "Done", content: <p className="text-sm">Second tab.</p> }]} />
      </Section>

      <Section title="Progress and facts">
        <BarList items={[{ label: "AI-Enabled School", value: 82, note: <BandLabel band="on_track" /> }, { label: "Cyber-Safe School", value: 40, note: <BandLabel band="needs_support" /> }, { label: "No data yet", value: null, note: <BandLabel band="no_data" /> }]} />
        <div className="mt-6"><Facts items={[["Venue", "Library"], ["Owner", "Nikhil Verma"], ["Not recorded", ""]]} /></div>
      </Section>

      <Section title="Form" description="Choose Save to see the error message.">
        <ActionForm submitLabel="Save" onSubmit={(v) => v.text("title") ? { ok: true, message: "Saved." } : { ok: false, message: "Enter a title." }}>
          <Field label="Title" hint="Use plain words."><Input name="title" /></Field>
        </ActionForm>
      </Section>

      <Section title="Long form, one step at a time">
        <StepForm submitLabel="Finish" onSubmit={() => ({ ok: true, message: "Finished." })} steps={[
          { title: "What", check: (v) => (v.text("name").trim() ? null : "Enter a name."), content: <Field label="Name"><Input name="name" /></Field> },
          { title: "Details", content: <Field label="Details"><Textarea name="details" /></Field> },
        ]} />
      </Section>

      <Section title="Messages">
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => announce({ ok: true, message: "Activity submitted." })}>Show success</Button>
          <Button variant="secondary" onClick={() => announce({ ok: false, message: "Choose a class first." })}>Show error</Button>
          <ReasonButton label="Return" title="Return this activity?" onSubmit={(r) => ({ ok: r.length > 9, message: r.length > 9 ? "Returned." : "Write at least 10 characters." })} />
        </div>
      </Section>

      <EmptyState title="Empty page" description="Say why the page is empty and what to do next." action={<Button variant="secondary">Next step</Button>} />
      <NoPermissionState backHref="/demo" backLabel="Back to the demo guide" />
      <Section title="Loading"><PageSkeleton /></Section>
    </main>
  );
}
