"use client";

import * as React from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Muted, Section } from "@/components/shared/kit";
import { LEVEL_NOTE, LevelChart } from "@/components/shared/level-chart";
import { PillarMark } from "@/components/shared/pillar-mark";
import { TaskList } from "@/components/shared/task-list";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { formatDisplayDate } from "@/lib/dates";
import { agreedLevels, approvedPlan, myUpcoming, schoolTasks, weekTasks } from "@/lib/workspace/selectors";
import { useToday, useWorkspace } from "@/components/workspace/context";

export function useSchoolHome(schoolId: string) {
  const demo = useWorkspace();
  const school = demo.state.schools.find((s) => s.id === schoolId)!;
  return { ...demo, school, base: `/school/${schoolId}`, tasks: schoolTasks(demo.state, demo.session, schoolId) };
}

export function CreateActivity({ schoolId, large }: { schoolId: string; large?: boolean }) {
  const { state, session } = useWorkspace();
  const active = state.schools.find((s) => s.id === schoolId)?.status === "active";
  if (!active || !can(session.role, "activity.create") || !approvedPlan(state, schoolId)) return null;
  return <Button asChild size={large ? "lg" : "default"} className={large ? "w-full sm:w-auto" : undefined}><Link href={`/school/${schoolId}/activities/new`}><Plus className="h-5 w-5" aria-hidden />Create activity</Link></Button>;
}

/** The person's own tasks for this week, seven at most. The Tasks page has the whole year. */
export function ToDo({ schoolId, title, empty }: { schoolId: string; title: string; empty: React.ReactNode }) {
  const { tasks } = useSchoolHome(schoolId);
  const { shown, total } = weekTasks(tasks);
  return (
    <Section title={title}>
      <TaskList items={shown} empty={empty} />
      <p className="mt-3 text-sm"><Link href={`/school/${schoolId}/tasks`} className="font-medium text-primary hover:underline">All my tasks</Link>{total > shown.length && <span className="text-ink-muted">. {total - shown.length} more this week</span>}</p>
    </Section>
  );
}

export function Today({ schoolId }: { schoolId: string }) {
  const today = useToday();
  const { state, session } = useWorkspace();
  const rows = myUpcoming(state, session, schoolId);
  return (
    <Section title="Today and next">
      {!rows.some((a) => a.plannedOn === today) && <Muted>Nothing is planned for today, {formatDisplayDate(today)}.</Muted>}
      <ul className="divide-y divide-border">
        {rows.map((a) => (
          <li key={a.id} className="relative py-2.5 last:pb-0">
            <Link href={`/school/${schoolId}/activities/${a.id}`} className="text-sm font-medium text-ink after:absolute after:inset-0 hover:text-primary">{a.title}</Link>
            <p className="flex flex-wrap gap-x-3 text-xs text-ink-muted"><PillarMark number={a.pillarNumber} short className="text-xs text-ink-muted" /><span>{a.plannedOn === today ? "Today" : formatDisplayDate(a.plannedOn)}, {a.startTime}, {a.venue}{a.status === "submitted" ? ". Waiting for approval" : ""}</span></p>
          </li>
        ))}
      </ul>
    </Section>
  );
}

export function LevelProfile({ schoolId, title = "Six-pillar profile" }: { schoolId: string; title?: string }) {
  const { state } = useWorkspace();
  const sets = agreedLevels(state, schoolId);
  return (
    <Section title={title} description={`Levels from the readiness audit. ${LEVEL_NOTE}`}>
      {sets.length ? <LevelChart sets={sets} /> : <Muted>The profile appears once the Principal and the mentor have signed the readiness audit.</Muted>}
    </Section>
  );
}
