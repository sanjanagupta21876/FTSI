"use client";

import Link from "next/link";
import { Muted, Section, score } from "@/components/shared/kit";
import { PageHeader } from "@/components/shared/page-header";
import { TaskList } from "@/components/shared/task-list";
import { schoolProblems } from "@/lib/workspace/selectors";
import { QUARTER_LABELS } from "@/lib/programme-year";
import { formatDisplayDate } from "@/lib/dates";
import { LevelProfile, ToDo, useSchoolHome } from "./parts";

export function PrincipalHome({ schoolId }: { schoolId: string }) {
  const { state, user, base } = useSchoolHome(schoolId);
  const problems = schoolProblems(state, schoolId).map((p) => ({ ...p, action: "Look" }));
  const latest = state.scorecards
    .filter((s) => s.schoolId === schoolId && s.status === "released")
    .sort((a, b) => b.period.localeCompare(a.period) || b.version - a.version)[0];
  return (
    <div className="space-y-5">
      <PageHeader scene={6} title={`Hello, ${user.fullName}`} />
      <ToDo schoolId={schoolId} title="Waiting for you" empty={<>Nothing needs your decision. <Link href={`${base}/scorecards`} className="font-medium text-primary hover:underline">Read the latest scorecard</Link> when you have a moment.</>} />
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <LevelProfile schoolId={schoolId} />
        <div className="space-y-5">
          <Section title="Latest scorecard">
            {latest ? (
              <div className="flex items-center justify-between gap-4">
                <div><p className="text-2xl font-semibold tabular-nums text-ink">{score(latest.snapshot?.overall)}</p><p className="text-xs text-ink-muted">Overall progress, {QUARTER_LABELS[latest.period]}. Released {formatDisplayDate(latest.releasedAt)}</p></div>
                <Link href={`${base}/scorecards/${latest.period}`} className="shrink-0 text-sm font-medium text-primary hover:underline">Read it</Link>
              </div>
            ) : <Muted>No scorecard has been released yet.</Muted>}
          </Section>
          <Section title="Needs attention"><TaskList items={problems} empty="No problems right now." /></Section>
        </div>
      </div>
    </div>
  );
}
