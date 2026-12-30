import { PILLAR_STEPS } from "@/lib/constants/pillar-steps";
import { addPlainDays, parsePlainDate } from "@/lib/dates";
import { blockedDateFor } from "./selectors";
import type { AnnualPlanRecord, PlanStepRecord, SchoolRecord, WorkspaceState } from "./types";

/** One time a pillar step happens in the year. */
export type YearStep = { code: string; occurrence: number; pillarNumber: number; title: string; output: string; from: number; to: number; times: number };

export const YEAR_STEPS: YearStep[] = Object.entries(PILLAR_STEPS).flatMap(([pillar, steps]) =>
  steps.flatMap((s, i) =>
    s.windows.map(([from, to], n) => ({ code: `P${pillar}.${i + 1}`, occurrence: n + 1, pillarNumber: Number(pillar), title: s.title, output: s.output, from, to, times: s.windows.length })),
  ),
);

/** First day of a month of the session. Months count from April (0) to March (11). */
export function sessionMonth(school: SchoolRecord, month: number): string {
  const start = parsePlainDate(school.sessionStartsOn);
  return new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + month, 1)).toISOString().slice(0, 10);
}

export const stepRecord = (plan: AnnualPlanRecord | undefined, step: Pick<YearStep, "code" | "occurrence">): PlanStepRecord | undefined =>
  plan?.steps.find((s) => s.code === step.code && s.occurrence === step.occurrence);

/** A free working day in the step's months, near the middle, that no other step has taken. Undefined when the months have passed. */
export function suggestedDate(state: WorkspaceState, school: SchoolRecord, step: YearStep, taken: ReadonlySet<string> = new Set()): string | undefined {
  const last = addPlainDays(sessionMonth(school, step.to + 1), -1);
  const soonest = addPlainDays(state.today, 7);
  const firstFree = (from: string) => {
    for (let day = from > soonest ? from : soonest; day <= last; day = addPlainDays(day, 1))
      if (parsePlainDate(day).getUTCDay() !== 0 && !blockedDateFor(state, school.id, day) && !taken.has(day)) return day;
    return undefined;
  };
  const first = sessionMonth(school, step.from);
  return firstFree(addPlainDays(first, 14)) ?? firstFree(first) ?? (taken.size ? suggestedDate(state, school, step) : undefined);
}

/** What to watch for on a date. These are warnings, never a refusal. */
export function dateWarnings(state: WorkspaceState, school: SchoolRecord, date: string, sectionIds: string[]): string[] {
  const block = blockedDateFor(state, school.id, date);
  const grades = [10, 12].filter((g) => school.classSections.some((c) => c.grade === g && sectionIds.includes(c.id)));
  return [
    ...(block ? [`This date is blocked: ${block.label}.`] : []),
    ...(parsePlainDate(date).getUTCDay() === 0 ? ["This date is a Sunday."] : []),
    ...(grades.length && date >= sessionMonth(school, 8) ? [`Keep Class ${grades.join(" and ")} light from December. Board exams are near.`] : []),
  ];
}
