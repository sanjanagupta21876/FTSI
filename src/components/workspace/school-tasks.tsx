"use client";

import * as React from "react";
import Link from "next/link";
import { ActionButton, ActionForm, Due, Facts, Field, Muted, ReasonButton, Section } from "@/components/shared/kit";
import { PageHeader } from "@/components/shared/page-header";
import { PillarMark } from "@/components/shared/pillar-mark";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { Tabs } from "@/components/ui/tabs";
import { can } from "@/lib/auth/permissions";
import { formatDisplayDate } from "@/lib/dates";
import { schoolStaff } from "@/lib/workspace/selectors";
import { TASK_EVENTS, isOfficeTask, mayClose, taskLists, type TaskView } from "@/lib/workspace/tasks";
import { useWorkspace } from "./context";
import { StepActivity } from "./school-plan";

function OwnerButton({ task }: { task: TaskView }) {
  const { state, run } = useWorkspace();
  return (
    <Modal title="Change owner" description={task.title} trigger={<Button size="sm" variant={task.needsOwner ? "secondary" : "ghost"}>{task.needsOwner ? "Choose owner" : "Change owner"}</Button>}>
      {(close) => (
        <ActionForm submitLabel="Save owner" onDone={close} onSubmit={(v) => run("changeTaskOwner", { id: task.id, ownerId: v.text("owner") })}>
          <Field label="Owner"><Select name="owner" defaultValue={task.ownerId}>{schoolStaff(state, task.schoolId).map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}</Select></Field>
        </ActionForm>
      )}
    </Modal>
  );
}

function TaskRow({ task: t, whole }: { task: TaskView; whole: boolean }) {
  const { state, session, run } = useWorkspace();
  const active = state.schools.find((s) => s.id === t.schoolId)?.status === "active";
  const close = active && mayClose(session, t);
  const assign = active && !t.closed && can(session.role, "task.assign") && t.role !== "mentor" && !isOfficeTask(t);
  return (
    <li id={t.id} className="scroll-mt-20 space-y-2 py-4 first:pt-0 last:pb-0 target:bg-primary-soft">
      <div>
        <p className="text-sm font-medium text-ink">{t.title}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
          <PillarMark number={t.pillarNumber || null} short className="text-xs text-ink-muted" />
          {!t.closed && <Due on={t.dueOn} overdue={t.overdue} />}
          {t.closed && <span>{t.status === "not_needed" ? `Not needed. ${t.reason}` : t.byRecord ? "Done, from the school's records" : `Done${t.closedByName ? ` by ${t.closedByName}` : ""}${t.closedAt ? ` on ${formatDisplayDate(t.closedAt)}` : ""}`}</span>}
          {(whole || t.needsOwner) && !t.closed && (t.needsOwner ? <Badge variant="attention">Needs an owner</Badge> : <span>{t.ownerName}</span>)}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {!t.closed && t.page && <Button asChild size="sm" variant="secondary"><Link href={`/school/${t.schoolId}/${t.page}`}>Open</Link></Button>}
        {!t.closed && !t.page && close && <ActionButton size="sm" variant="secondary" onAction={() => run("finishTask", { id: t.id })}>Done<span className="sr-only">: {t.title}</span></ActionButton>}
        {!t.closed && close && <ReasonButton label="Not needed" title="Is this task not needed?" description={t.title} variant="ghost" onSubmit={(reason) => run("skipTask", { id: t.id, reason })} />}
        {assign && t.needsOwner && <OwnerButton task={t} />}
        {t.status !== "open" && !t.closedByPlan && close && <ActionButton size="sm" variant="ghost" onAction={() => run("reopenTask", { id: t.id })}>Open again</ActionButton>}
        <details className="w-full text-sm">
          <summary className="inline-flex min-h-9 cursor-pointer items-center text-xs font-medium text-primary">Details</summary>
          <div className="mt-1 rounded-md bg-surface-subtle p-3">
            <Facts items={[["Result", t.output], ["Owner", t.ownerName], ["FTSI task", t.taskId], ...(t.dependsOn ? [["Usually after", t.dependsOn] as [string, string]] : [])]} />
            {t.code && !t.closed && <div className="mt-2"><StepActivity schoolId={t.schoolId} step={{ code: t.code, occurrence: /^[1-9]$/.test(t.occurrence) ? Number(t.occurrence) : 1 }} /></div>}
            {assign && !t.needsOwner && <div className="mt-2 -ml-3"><OwnerButton task={t} /></div>}
            {t.history.length > 0 && <ul className="mt-3 space-y-1 border-t border-border pt-2 text-xs text-ink-muted">{t.history.map((h, i) => <li key={i}>{formatDisplayDate(h.at)}. {h.text}</li>)}</ul>}
          </div>
        </details>
      </div>
    </li>
  );
}

const PAGE = 20;
function TaskRows({ rows, whole, empty }: { rows: TaskView[]; whole: boolean; empty: string }) {
  const [shown, setShown] = React.useState(PAGE);
  if (!rows.length) return <Muted>{empty}</Muted>;
  return (
    <Section title={`${rows.length} ${rows.length === 1 ? "task" : "tasks"}`}>
      <ul className="divide-y divide-border">{rows.slice(0, shown).map((t) => <TaskRow key={t.id} task={t} whole={whole} />)}</ul>
      {rows.length > shown && <Button variant="ghost" className="mt-3 -ml-3 text-primary" onClick={() => setShown(shown + PAGE)}>Show more</Button>}
    </Section>
  );
}

function EventButton({ schoolId }: { schoolId: string }) {
  const { run } = useWorkspace();
  const [event, setEvent] = React.useState<(typeof TASK_EVENTS)[number]>(TASK_EVENTS[0]);
  return (
    <Modal title="Something came up" description="Some things have no date in the year. Choose one and we add its tasks." trigger={<Button variant="secondary" size="sm">Something came up</Button>}>
      {(close) => (
        <ActionForm submitLabel="Add tasks" onDone={close} onSubmit={() => run("addEventTasks", { schoolId, event: event.key })}>
          <Field label="What is it?" hint={event.hint}><Select value={event.key} onChange={(e) => setEvent(TASK_EVENTS.find((x) => x.key === e.target.value) ?? TASK_EVENTS[0])}>{TASK_EVENTS.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}</Select></Field>
        </ActionForm>
      )}
    </Modal>
  );
}

export function SchoolTasks({ schoolId }: { schoolId: string }) {
  const { state, session } = useWorkspace();
  const runsSchool = session.role !== "teacher" && session.role !== "pillar_lead";
  const [whole, setWhole] = React.useState(session.role !== "ops" && !["principal", "coordinator", "mentor"].includes(session.role));
  const everyone = runsSchool && whole;
  const lists = taskLists(state, session, schoolId, everyone);
  const active = state.schools.find((s) => s.id === schoolId)?.status === "active";
  const unowned = runsSchool ? taskLists(state, session, schoolId, true) : null;
  const missing = unowned ? [...unowned.week, ...unowned.later].filter((t) => t.needsOwner) : [];
  return (
    <div className="max-w-4xl space-y-5">
      <PageHeader title={everyone ? "School tasks" : "My tasks"} actions={active && can(session.role, "task.event") && <EventButton schoolId={schoolId} />} />
      {!active && !state.tasks.some((t) => t.schoolId === schoolId) && <Muted>The task list is made when FTSI activates the school.</Muted>}
      {runsSchool && (
        <Select aria-label="Whose tasks" value={whole ? "all" : "mine"} onChange={(e) => setWhole(e.target.value === "all")} className="sm:max-w-60"><option value="mine">My tasks</option><option value="all">Everyone in the school</option></Select>
      )}
      {missing.length > 0 && can(session.role, "task.assign") && (
        <Section title={`${missing.length} ${missing.length === 1 ? "task needs" : "tasks need"} an owner`} description="Name the pillar leads and most of these get an owner by themselves." action={<Button asChild size="sm" variant="secondary"><Link href={`/school/${schoolId}/team`}>Name leads</Link></Button>}>
          <Muted>Or choose an owner for one task below, with Everyone in the school.</Muted>
        </Section>
      )}
      <Tabs
        key={everyone ? "all" : "mine"}
        label="Tasks"
        items={[
          { value: "week", label: "This week", count: lists.week.length, content: <TaskRows rows={lists.week} whole={everyone} empty="Nothing is due this week." /> },
          { value: "later", label: "Later", count: lists.later.length, content: <TaskRows rows={lists.later} whole={everyone} empty="Nothing is planned for later." /> },
          { value: "done", label: "Done", content: <TaskRows rows={lists.done} whole={everyone} empty="Nothing is done yet." /> },
        ]}
      />
    </div>
  );
}
