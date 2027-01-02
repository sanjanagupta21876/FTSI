"use client";

import * as React from "react";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { NoPermissionState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { PILLARS } from "@/lib/constants/pillars";
import { formatDisplayDate } from "@/lib/dates";
import { approvedPlan, currentProgress, recommendations } from "@/lib/workspace/selectors";
import { QUARTER_LABELS } from "@/lib/programme-year";
import { BandLabel, BarList, Muted, Section, StatRow, score } from "@/components/shared/kit";
import { HelpThread } from "./help";
import { AddAction } from "./school-actions";
import { ActivityDecision } from "./school-activity";
import { LabWeekButton } from "./school-forms";
import { ActivityList } from "./school-activities";
import { useWorkspace } from "@/components/workspace/context";
import { HowPillar } from "./how-calculated";
import { BehindPlan } from "./school-scorecards";

type P = { schoolId: string };
const useSchool = (schoolId: string) => {
  const demo = useWorkspace();
  return { ...demo, school: demo.state.schools.find((s) => s.id === schoolId)! };
};

export function SchoolPillar({ schoolId, number }: P & { number: number }) {
  const { state } = useSchool(schoolId);
  const pillar = PILLARS.find((p) => p.number === number);
  const progress = currentProgress(state, schoolId);
  const p = progress.pillars[number - 1];
  if (!pillar || !p) return <NoPermissionState message="We could not find that pillar." backHref={`/school/${schoolId}`} backLabel="Back to school" />;
  const advice = recommendations(state, schoolId, progress.pillars).find((r) => r.pillarNumber === number);
  return (
    <div className="space-y-6">
      <PageHeader scene={number} title={pillar.name} breadcrumbs={[{ label: "Home", href: `/school/${schoolId}` }, { label: `Pillar ${number}` }]} actions={<>{p.score !== null && <BandLabel band={p.band} />}<HowPillar schoolId={schoolId} name={pillar.name} progress={p} weights={progress.weights} /></>} />
      <StatRow items={[{ label: "Progress", value: score(p.score) }, { label: "Activities accepted", value: `${p.acceptedActivities} of ${p.plannedActivities}`, detail: "Planned to date" }, { label: "Evidence accepted", value: `${p.acceptedEvidence} of ${p.expectedEvidence}`, detail: "Expected by now" }]} />
      <BehindPlan schoolId={schoolId} only={number} />
      {advice && <Section title="Recommended action" action={<AddAction schoolId={schoolId} pillarNumber={number} title={advice.action} />}><p className="text-sm text-ink">{advice.gap}. {advice.action}</p></Section>}
      <Section title="Activities" flush><ActivityList rows={state.activities.filter((a) => a.schoolId === schoolId && a.pillarNumber === number).sort((a, b) => b.plannedOn.localeCompare(a.plannedOn))} hidePillar /></Section>
      <HelpThread schoolId={schoolId} pillarNumber={number} />
    </div>
  );
}

export function SchoolLab({ schoolId }: P) {
  const { state, session, school } = useSchool(schoolId);
  const logs = state.labLogs.filter((l) => l.schoolId === schoolId).sort((a, b) => b.weekStartsOn.localeCompare(a.weekStartsOn));
  const sum = (key: "used" | "timetabled") => logs.reduce((n, l) => n + l[key], 0);
  const percent = Math.round((sum("used") / (sum("timetabled") || 1)) * 100);
  const target = approvedPlan(state, schoolId)?.targets.find((t) => t.key === "p3_lab_utilisation")?.agreedValue;
  return <div className="space-y-6"><PageHeader title="Lab use" description="Timetabled lab periods that were used, by week." actions={school.status === "active" && can(session.role, "lab.log") && <LabWeekButton schoolId={schoolId} />} />{logs.length > 0 && <StatRow items={[{ label: "Lab use this year", value: `${percent}%`, detail: `${sum("used")} of ${sum("timetabled")} periods`, tone: target && percent < target ? "danger" : undefined }, { label: "Target", value: target === undefined ? "Not set" : `${target}%`, detail: target === undefined ? "Set in the year plan" : percent >= target ? "Reached so far" : `${target - percent} points to go` }]} />}<Section title="Weekly record">{logs.length ? <BarList items={logs.map((l) => ({ label: `Week of ${formatDisplayDate(l.weekStartsOn)}`, value: (l.used / l.timetabled) * 100, note: `${l.used} of ${l.timetabled}` }))} /> : <Muted>No lab weeks recorded.</Muted>}</Section></div>;
}

export function SchoolApprovals({ schoolId }: P) {
  const { state } = useSchool(schoolId);
  const activities = state.activities.filter((a) => a.schoolId === schoolId && a.status === "submitted");
  const plans = state.annualPlans.filter((p) => p.schoolId === schoolId && p.status === "submitted");
  const cards = state.scorecards.filter((s) => s.schoolId === schoolId && s.status === "ready" && !s.principalSignedAt);
  return (
    <div className="space-y-6">
      <PageHeader title="Approvals" description="Everything waiting for the Principal's decision." />
      {!activities.length && !plans.length && !cards.length && <Muted>No decisions are waiting.</Muted>}
      {plans.map((p) => <Section key={p.id} title={`Year plan version ${p.version}`} action={<Button asChild size="sm"><Link href={`/school/${schoolId}/plan`}>Review plan</Link></Button>}><Muted>Submitted {formatDisplayDate(p.submittedAt)}</Muted></Section>)}
      {cards.map((s) => <Section key={s.id} title={`${QUARTER_LABELS[s.period]} scorecard`} action={<Button asChild size="sm"><Link href={`/school/${schoolId}/scorecards/${s.period}`}>Review and sign</Link></Button>}><Muted>Prepared by {s.preparedByName}</Muted></Section>)}
      {activities.map((a) => (
        <Section key={a.id} title={a.title} description={PILLARS[a.pillarNumber - 1]?.name}>
          <p className="text-sm text-ink">{a.objective}</p>
          <p className="mt-1 text-sm text-ink-muted">{formatDisplayDate(a.plannedOn)}, {a.startTime}. {a.venue}. {state.users.find((u) => u.id === a.teacherId)?.fullName}. {a.sectionsCovered.join(", ") || "Teachers only"}.</p>
          {a.clashOverrideReason && <p className="mt-1 text-sm font-medium text-attention">On a blocked date: {a.clashOverrideReason}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-2"><ActivityDecision activity={a} /><Button asChild size="sm" variant="ghost"><Link href={`/school/${schoolId}/activities/${a.id}`}>See the full plan</Link></Button></div>
        </Section>
      ))}
    </div>
  );
}
