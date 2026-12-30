"use client";

import Link from "next/link";
import { Muted, Section } from "@/components/shared/kit";
import { PageHeader } from "@/components/shared/page-header";
import { PillarMark } from "@/components/shared/pillar-mark";
import { Badge } from "@/components/ui/badge";
import { nextToolkitStep } from "@/lib/constants/pillar-steps";
import { DEMO_TODAY } from "@/lib/demo/clock";
import { activityReportDue, reportDaysLate } from "@/lib/demo/selectors";
import { CreateActivity, ToDo, Today, useSchoolHome } from "./parts";

export function PillarLeadHome({ schoolId }: { schoolId: string }) {
  const { state, user, school, base } = useSchoolHome(schoolId);
  const own = school.pillarLeads.filter((l) => l.userId === user.id).map((l) => l.pillarNumber).sort();
  return (
    <div className="max-w-3xl space-y-5">
      <PageHeader title={`Hello, ${user.fullName}`} actions={<CreateActivity schoolId={schoolId} large />} />
      <Today schoolId={schoolId} />
      <ToDo schoolId={schoolId} title="To do" empty={<>You have nothing waiting. <Link href={`${base}/evidence`} className="font-medium text-primary hover:underline">Check your evidence</Link> next.</>} />
      <Section title={own.length === 1 ? "Your pillar" : "Your pillars"}>
        {own.length ? (
          <ul className="divide-y divide-border">
            {own.map((n) => {
              const step = nextToolkitStep(n, DEMO_TODAY);
              const late = state.activities.filter((a) => a.schoolId === schoolId && a.pillarNumber === n && reportDaysLate(state, a, activityReportDue(state, a)) > 0).length;
              return (
                <li key={n} className="relative space-y-1 py-3 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link href={`${base}/pillars/${n}`} className="after:absolute after:inset-0"><PillarMark number={n} className="font-medium" /></Link>
                    {late > 0 && <Badge variant="danger">{late} overdue</Badge>}
                  </div>
                  {step && <p className="text-sm text-ink">Next Toolkit step: {step.title}<span className="block text-xs text-ink-muted">To show for it: {step.output.toLowerCase()}</span></p>}
                </li>
              );
            })}
          </ul>
        ) : <Muted>You do not lead a pillar yet. Ask your coordinator to assign one.</Muted>}
      </Section>
    </div>
  );
}
