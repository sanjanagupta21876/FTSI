"use client";

import { addPlainDays } from "@/lib/dates";
import { useToday } from "@/components/workspace/context";
import Link from "next/link";
import { Due, Muted, Section } from "@/components/shared/kit";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/states";
import { TaskList } from "@/components/shared/task-list";
import { Button } from "@/components/ui/button";
import { currentStageName, mentorNextAction, pendingReviews } from "@/lib/workspace/selectors";
import { ActionTable } from "../school-actions";
import { useMentorSchools } from "../mentor";
import { LevelProfile } from "./parts";

export function MentorHome() {
  const today = useToday();
  const { state, session, rows } = useMentorSchools();
  if (!rows.length) return <><PageHeader title="Your schools" /><EmptyState title="No schools assigned" description="Schools appear here once the Programme Director approves an assignment." /></>;
  const reviews = pendingReviews(state, session);
  const week = addPlainDays(today, 7);
  const due = rows
    .flatMap((r) => [
      ...(r.checkInDue <= week ? [{ id: `c-${r.school.id}`, title: `Weekly check-in: ${r.school.name}`, on: r.checkInDue, href: `/mentor/schools/${r.school.id}/check-ins/new` }] : []),
      ...(r.visit?.status === "planned" && r.visit.plannedOn <= week ? [{ id: `v-${r.school.id}`, title: `Monthly visit: ${r.school.name}`, on: r.visit.plannedOn, href: `/mentor/schools/${r.school.id}` }] : []),
    ])
    .sort((a, b) => a.on.localeCompare(b.on));
  return (
    <div className="space-y-5">
      <PageHeader scene={5} title="Your schools" actions={reviews > 0 && <Button asChild><Link href="/mentor/reviews">Review {reviews} {reviews === 1 ? "record" : "records"}</Link></Button>} />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Section title="Who needs you most">
          <TaskList empty="" items={rows.map((r) => {
            const next = mentorNextAction(state, r.school.id);
            return { id: r.school.id, title: r.school.name, detail: `${next.reason}. Stage: ${currentStageName(state, r.school.id)}`, href: next.href, action: next.action };
          })} />
        </Section>
        <Section title="Due this week">
          {due.length ? <ul className="divide-y divide-border">{due.map((d) => <li key={d.id} className="relative flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"><Link href={d.href} className="text-sm text-ink after:absolute after:inset-0 hover:text-primary">{d.title}</Link><Due on={d.on} overdue={d.on < today} /></li>)}</ul> : <Muted>No check-ins or visits are due this week.</Muted>}
        </Section>
      </div>
      <Section title="Open action points" flush><ActionTable actions={state.actions.filter((a) => a.status === "open" && rows.some((r) => r.school.id === a.schoolId))} showSchool /></Section>
      <LevelProfile schoolId={rows[0]!.school.id} title={`Six-pillar profile: ${rows[0]!.school.name}`} />
    </div>
  );
}
