"use client";

import Link from "next/link";
import { BandLabel, Bar, Muted, Section, score } from "@/components/shared/kit";
import { PageHeader } from "@/components/shared/page-header";
import { PillarMark } from "@/components/shared/pillar-mark";
import { StageBar } from "@/components/shared/stage-bar";
import { currentProgress, schoolStages, waitingForOthers } from "@/lib/workspace/selectors";
import { CreateActivity, ToDo, useSchoolHome } from "./parts";

export function CoordinatorHome({ schoolId }: { schoolId: string }) {
  const { state, base } = useSchoolHome(schoolId);
  const waiting = waitingForOthers(state, schoolId);
  const progress = currentProgress(state, schoolId);
  return (
    <div className="space-y-5">
      <PageHeader scene={6} title="This week" actions={<CreateActivity schoolId={schoolId} />} />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <ToDo schoolId={schoolId} title="Your tasks" empty={<>Nothing needs you right now. <Link href={`${base}/evidence`} className="font-medium text-primary hover:underline">Check the evidence list</Link> for gaps.</>} />
        <Section title="Waiting for someone else">
          {waiting.length ? (
            <ul className="divide-y divide-border">
              {waiting.map((w) => <li key={w.id} className="relative py-2.5 first:pt-0 last:pb-0"><Link href={w.href} className="text-sm text-ink after:absolute after:inset-0 hover:text-primary">{w.title}</Link><p className="text-xs text-ink-muted">With {w.who}</p></li>)}
            </ul>
          ) : <Muted>Nobody is holding up your work.</Muted>}
        </Section>
      </div>
      <StageBar stages={schoolStages(state, schoolId)} />
      <Section title="Six pillars" description="Progress so far, from accepted records.">
        <ul className="divide-y divide-border">
          {progress.pillars.map((p) => (
            <li key={p.pillarNumber} className="relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 py-2.5 first:pt-0 last:pb-0 md:grid-cols-[minmax(0,1fr)_12rem_3rem_7.5rem]">
              <Link href={`${base}/pillars/${p.pillarNumber}`} className="after:absolute after:inset-0"><PillarMark number={p.pillarNumber} /></Link>
              <span className="hidden md:block"><Bar value={p.score} label="Progress" /></span>
              <span className="text-right text-sm font-medium tabular-nums">{score(p.score)}</span>
              <span className="col-span-2 md:col-span-1 md:text-right">{p.band !== "on_track" && <BandLabel band={p.band} />}</span>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}
