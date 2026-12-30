"use client";

import * as React from "react";
import { PILLARS } from "@/lib/constants/pillars";
import { activeMentorId, behindPillars, currentProgress, currentStageName, evidenceSummary, schoolAudit, schoolWorkload } from "@/lib/workspace/selectors";
import type { AuditRecord } from "@/lib/workspace/types";
import { useWorkspace } from "@/components/workspace/context";

export const mean = (values: Array<number | null>) => {
  const known = values.filter((v): v is number => v !== null);
  return known.length ? known.reduce((a, b) => a + b, 0) / known.length : null;
};

export function useProgramme() {
  const demo = useWorkspace();
  const { state } = demo;
  const rows = React.useMemo(
    () =>
      state.schools.map((school) => ({
        school,
        progress: currentProgress(state, school.id),
        workload: schoolWorkload(state, school.id),
        evidence: evidenceSummary(state, school.id),
        behind: behindPillars(state, school.id),
        audit: schoolAudit(state, school.id),
        stage: currentStageName(state, school.id),
        mentor: state.users.find((u) => u.id === activeMentorId(state, school.id)),
      })),
    [state],
  );
  const pillars = PILLARS.map((p) => ({ ...p, value: mean(rows.map((r) => r.progress.pillars[p.number - 1]?.score ?? null)) }));
  return { ...demo, rows, pillars, overall: mean(rows.map((r) => r.progress.overall)), measured: rows.filter((r) => r.progress.overall !== null).length };
}
export type ProgrammeRow = ReturnType<typeof useProgramme>["rows"][number];

export const levelTotal = (audit: Pick<AuditRecord, "pillarLevels"> | undefined) => Object.values(audit?.pillarLevels ?? {}).reduce((n, l) => n + l.level, 0);
