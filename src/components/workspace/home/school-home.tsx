"use client";

import Link from "next/link";
import { BandLabel, BarList, Muted, Section } from "@/components/shared/kit";
import { PageHeader } from "@/components/shared/page-header";
import { StageBar } from "@/components/shared/stage-bar";
import { StatusLabel } from "@/components/shared/status-label";
import { TaskList } from "@/components/shared/task-list";
import { PILLARS } from "@/lib/constants/pillars";
import { currentProgress, schoolProblems, schoolStages } from "@/lib/workspace/selectors";
import { StartHere } from "../induction";
import { SchoolSetup } from "../setup";
import { CoordinatorHome } from "./coordinator";
import { LevelProfile, useSchoolHome } from "./parts";
import { PillarLeadHome } from "./pillar-lead";
import { PrincipalHome } from "./principal";
import { TeacherHome } from "./teacher";

/** What FTSI staff see when they open a school. */
function SchoolOverview({ schoolId }: { schoolId: string }) {
  const { state, school, base } = useSchoolHome(schoolId);
  return (
    <div className="space-y-5">
      <PageHeader scene={6} title="School overview" description={`${school.city}, ${school.state}. Session ${school.sessionLabel}.`} actions={school.status !== "active" && <StatusLabel status={school.status} />} />
      <Section title="Needs attention"><TaskList items={schoolProblems(state, schoolId, 5).map((p) => ({ ...p, action: "Look" }))} empty={<>No problems right now. <Link href={`${base}/scorecards`} className="font-medium text-primary hover:underline">Open the scorecards</Link>.</>} /></Section>
      <StageBar stages={schoolStages(state, schoolId)} />
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Section title="Progress by pillar" description="From accepted records only."><BarList items={currentProgress(state, schoolId).pillars.map((p) => ({ label: PILLARS[p.pillarNumber - 1]!.name, value: p.score, href: `${base}/pillars/${p.pillarNumber}`, note: p.band !== "on_track" && <BandLabel band={p.band} /> }))} /></Section>
        <LevelProfile schoolId={schoolId} />
      </div>
    </div>
  );
}

export function SchoolHome({ schoolId }: { schoolId: string }) {
  const { session, school } = useSchoolHome(schoolId);
  // Until the compulsory items are complete and FTSI has activated the school, setup is the home page.
  if (school.status === "onboarding" && (session.role === "coordinator" || session.role === "principal")) return <SchoolSetup schoolId={schoolId} />;
  if (school.status === "onboarding" && (session.role === "pillar_lead" || session.role === "teacher"))
    return (
      <div className="space-y-5">
        <PageHeader title="Welcome" description={`${school.name} is being set up.`} />
        <StartHere schoolId={schoolId} />
        <Section title="No school tasks yet"><Muted>Your Coordinator and FTSI are finishing the setup. Your tasks appear here when the school is active.</Muted></Section>
      </div>
    );
  switch (session.role) {
    case "teacher": return <TeacherHome schoolId={schoolId} />;
    case "pillar_lead": return <PillarLeadHome schoolId={schoolId} />;
    case "coordinator": return <CoordinatorHome schoolId={schoolId} />;
    case "principal": return <PrincipalHome schoolId={schoolId} />;
    default: return <SchoolOverview schoolId={schoolId} />;
  }
}
