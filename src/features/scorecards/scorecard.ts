/**
 * The one place where every scorecard number is worked out. The screens, Demo Mode and the server that
 * freezes a live scorecard all call it, so the same records always give the same number.
 */
import { PILLARS } from "@/lib/constants/pillars";
import { addPlainDays, formatDisplayDate } from "@/lib/dates";
import { QUARTERS, QUARTER_LABELS, quarterEnd, yearShare, type Quarter } from "@/lib/programme-year";
import { acceptedActivities, activityReportDue, approvedPlan, currentQuarter, reportDaysLate, type AcceptedActivity } from "@/lib/workspace/records";
import type { ActivityRecord, AnnualPlanRecord, SchoolRecord, ScorecardSnapshotRecord, WorkspaceState } from "@/lib/workspace/types";
import { calculateCountMetric, calculateRatioMetric, calculateWeightedQuizAverage, isPillarBehind, type CalculatedMetric, type RecordSource, type ScorecardAreaKey } from "./calculations";
import { calculateOverallProgress, calculatePillarProgress, type PillarProgress } from "./pillar-progress";

const page = (a: ActivityRecord) => `activities/${a.id}`;
const asSource = (a: AcceptedActivity, detail = `Done on ${formatDisplayDate(a.report.conductedOn)}, report accepted`): RecordSource => ({ label: a.title, detail, page: page(a), counted: true });

/** First day of a quarter. */
const quarterStart = (quarter: Quarter, sessionStartsOn: string) =>
  quarter === "q1" ? sessionStartsOn : addPlainDays(quarterEnd(QUARTERS[QUARTERS.indexOf(quarter) - 1]!, sessionStartsOn), 1);

/** Seven performance areas at the end of `quarter`. AI lessons count the quarter; the others count from April. */
export function computeMetrics(state: WorkspaceState, schoolId: string, quarter: Quarter): CalculatedMetric[] {
  const school = state.schools.find((s) => s.id === schoolId);
  const starts = school?.sessionStartsOn ?? state.today;
  const until = quarterEnd(quarter, starts);
  const accepted = acceptedActivities(state, schoolId, until);
  const counts = state.indicators
    .filter((i) => i.schoolId === schoolId && i.quarter <= quarter)
    .sort((a, b) => b.quarter.localeCompare(a.quarter))[0];
  const confirmed = (detail: string): RecordSource[] =>
    counts ? [{ label: `Count confirmed for ${QUARTER_LABELS[counts.quarter]} by ${counts.confirmedByName || "the Coordinator"}`, detail, counted: true }] : [];

  const quizzes = accepted.flatMap((a) =>
    a.report.quizAverage !== undefined && a.report.quizRespondents ? [{ a, quizAverage: a.report.quizAverage, quizRespondents: a.report.quizRespondents }] : [],
  );

  const capsules = accepted.filter((a) => a.capsule);
  const sections = (school?.classSections ?? []).filter((c) => c.grade >= 6).map((c) => `${c.grade}${c.section}`).map((name) => {
    const done = ([1, 2] as const).map((n) => capsules.find((a) => a.capsule === n && a.sectionsCovered.includes(name)));
    return { name, done, complete: done.every(Boolean) };
  });

  const labs = state.labLogs.filter((l) => l.schoolId === schoolId && l.weekStartsOn <= until).sort((a, b) => a.weekStartsOn.localeCompare(b.weekStartsOn));
  const lessons = accepted.filter((a) => a.type === "ai_lesson" && a.report.conductedOn >= quarterStart(quarter, starts));
  const outside = accepted.filter((a) => ["visit", "expert_talk", "mentor_session"].includes(a.type));
  // Before the first accepted report, no lessons is missing data. Afterwards it is a real 0.
  const number = (list: unknown[]) => (accepted.length ? list.length : null);

  const from = (metric: CalculatedMetric, sources: RecordSource[]): CalculatedMetric => ({ ...metric, sources });
  return [
    from(calculateRatioMetric("teacher_competency", "Teacher competency", counts?.certifiedTeachers ?? 0, counts ? school?.teacherCount ?? 0 : 0), confirmed(`${counts?.certifiedTeachers} certified of ${school?.teacherCount} teachers`)),
    from(calculateWeightedQuizAverage(quizzes), quizzes.map((q) => asSource(q.a, `Average ${q.quizAverage}%, ${q.quizRespondents} replies`))),
    from(calculateRatioMetric("cyber_safety_awareness", "Cyber-safety awareness", sections.filter((s) => s.complete).length, capsules.length ? sections.length : 0),
      sections.map((s) => ({ label: `Class ${s.name}`, detail: s.done.map((a, i) => (a ? `Capsule ${i + 1} on ${formatDisplayDate(a.report.conductedOn)}` : `Capsule ${i + 1} not accepted yet`)).join(". "), counted: s.complete }))),
    from(calculateCountMetric("ai_in_teaching", "AI in teaching", number(lessons)), lessons.map((a) => asSource(a))),
    from(calculateCountMetric("innovation_projects", "Innovation projects", counts ? counts.testedPrototypes : null), confirmed(`${counts?.testedPrototypes} projects with a tested prototype`)),
    from(calculateRatioMetric("lab_utilisation", "Lab utilisation", labs.reduce((sum, l) => sum + l.used, 0), labs.reduce((sum, l) => sum + l.timetabled, 0)),
      labs.map((l) => ({ label: `Week of ${formatDisplayDate(l.weekStartsOn)}`, detail: `${l.used} of ${l.timetabled} periods used`, page: "lab", counted: true }))),
    from(calculateCountMetric("industry_engagement", "Industry engagement", number(outside)), outside.map((a) => asSource(a))),
  ];
}

export const AREA_DESCRIPTIONS: Record<ScorecardAreaKey, string> = {
  teacher_competency: "Certified teachers ÷ all teachers",
  student_learning: "Quiz average weighted by respondents",
  cyber_safety_awareness: "Classes that completed both capsules ÷ classes 6 to 12",
  ai_in_teaching: "AI lessons taught in the quarter and accepted",
  innovation_projects: "Projects with a tested prototype, since April",
  lab_utilisation: "Lab periods used ÷ timetabled",
  industry_engagement: "Accepted visits, talks and mentor sessions, since April",
};

/** In words, how each number is worked out. */
export const AREA_RULES: Record<ScorecardAreaKey, string> = {
  teacher_competency: "Teachers with a certificate, divided by all teachers. The Coordinator confirms the count each quarter.",
  student_learning: "Every quiz average in an accepted report, weighted by the number of replies.",
  cyber_safety_awareness: "Classes with both cyber capsules in accepted reports, divided by all classes from 6 to 12.",
  ai_in_teaching: "AI lessons taught in this quarter, with an accepted report.",
  innovation_projects: "Projects with a tested prototype since April. The Coordinator confirms the count each quarter.",
  lab_utilisation: "Lab periods used, divided by lab periods in the timetable, since April.",
  industry_engagement: "Visits, expert talks and mentor sessions since April, with an accepted report.",
};

/**
 * Plan targets that can be compared with a performance area in the same unit. Annual totals are
 * scaled to the quarter; lab utilisation is a rate, so it keeps its full target.
 */
export function areaTargets(plan: AnnualPlanRecord | undefined, quarter: Quarter) {
  const value = (key: string) => plan?.targets.find((t) => t.key === key)?.agreedValue ?? 0;
  const share = yearShare(quarter);
  const row = (pillars: number[], area: ScorecardAreaKey, year: number, steady = false) => ({ pillars, area, year, target: steady ? year : year * share });
  return [
    row([1, 2], "teacher_competency", value("p1_teachers_certified")),
    row([2], "cyber_safety_awareness", value("p2_students_capsules")),
    row([3], "lab_utilisation", value("p3_lab_utilisation"), true),
    row([3], "innovation_projects", value("p3_tested_prototypes")),
    row([5], "industry_engagement", value("p5_industry_visits") + value("p5_expert_talks")),
  ];
}

const COMMITTED = new Set(["approved", "report_due", "report_submitted", "accepted"]);

export function computePillars(state: WorkspaceState, schoolId: string, quarter: Quarter, metrics = computeMetrics(state, schoolId, quarter)): PillarProgress[] {
  const school = state.schools.find((s) => s.id === schoolId);
  const end = quarterEnd(quarter, school?.sessionStartsOn ?? state.today);
  const until = end < state.today ? end : state.today;
  const plan = approvedPlan(state, schoolId);
  const targets = areaTargets(plan, quarter);
  const accepted = acceptedActivities(state, schoolId, until);

  return PILLARS.map(({ number }) => {
    const done = accepted.filter((a) => a.pillarNumber === number);
    // An activity counts as planned once it is accepted or its report is overdue, so a report that is
    // still in time never lowers the score.
    const planned = state.activities.filter(
      (a) => a.schoolId === schoolId && a.pillarNumber === number && COMMITTED.has(a.status) && a.plannedOn <= until && (done.some((d) => d.id === a.id) || activityReportDue(state, a) < state.today),
    );
    const requirements = state.evidenceRequirements.filter((r) => r.pillarNumber === number).map((r) => ({
      ...r,
      item: state.evidenceItems.find((e) => e.schoolId === schoolId && e.requirementId === r.id && e.status === "accepted" && e.evidenceOn <= until),
    }));
    const ready = requirements.filter((r) => r.item).length;
    const mapped = plan
      ? targets.filter((t) => t.pillars.includes(number)).map((t) => {
          const metric = metrics.find((m) => m.areaKey === t.area)!;
          return { label: metric.label, value: metric.value, target: t.target, unit: metric.unit };
        })
      : [];
    return calculatePillarProgress(
      {
        pillarNumber: number,
        acceptedActivities: done.length,
        plannedActivities: Math.max(planned.length, done.length),
        acceptedEvidence: ready,
        // Nothing is expected before the year plan is approved.
        expectedEvidence: plan ? Math.max(1, Math.round(requirements.length * yearShare(quarter))) : 0,
        hasRecords: planned.length > 0 || done.length > 0 || ready > 0 || mapped.some((t) => t.target > 0 && t.value !== null && (t.unit !== "count" || t.value > 0)),
        targets: mapped,
        sources: [
          ...done.map((a) => asSource(a)),
          ...planned.filter((a) => !done.some((d) => d.id === a.id)).map((a) => ({ label: a.title, detail: `Planned for ${formatDisplayDate(a.plannedOn)}, no accepted report yet`, page: page(a), counted: false })),
          ...requirements.map((r) => ({ label: r.label, detail: r.item ? `Evidence of ${formatDisplayDate(r.item.evidenceOn)}, accepted` : "Evidence not accepted yet", page: `evidence#${r.id}`, counted: !!r.item })),
        ],
      },
      state.weights,
    );
  });
}

/** Everything a scorecard shows, worked out now. Preparing a scorecard stores this and nothing changes it. */
export function liveSnapshot(state: WorkspaceState, schoolId: string, quarter: Quarter): ScorecardSnapshotRecord {
  const metrics = computeMetrics(state, schoolId, quarter);
  const pillars = computePillars(state, schoolId, quarter, metrics);
  const start = state.startFigures.find((s) => s.schoolId === schoolId)?.values ?? {};
  const targets = areaTargets(approvedPlan(state, schoolId), quarter);
  return {
    capturedAt: "",
    metrics,
    pillars,
    overall: calculateOverallProgress(pillars),
    weights: { ...state.weights },
    areas: Object.fromEntries(metrics.map((m) => [m.areaKey, { start: start[m.areaKey] ?? null, target: targets.find((t) => t.area === m.areaKey)?.year || null }])) as ScorecardSnapshotRecord["areas"],
  };
}

/** Latest version for a period. Older versions stay in state as history. */
export function latestScorecard(state: WorkspaceState, schoolId: string, period: Quarter) {
  return state.scorecards
    .filter((s) => s.schoolId === schoolId && s.period === period)
    .sort((a, b) => b.version - a.version)[0];
}

/** Current programme-to-date position of a school, always calculated live. */
export function currentProgress(state: WorkspaceState, schoolId: string): ScorecardSnapshotRecord {
  return liveSnapshot(state, schoolId, currentQuarter(state, state.schools.find((s) => s.id === schoolId)));
}

/** A quarter can be prepared once it has entered its final week. */
export function canPrepareQuarter(school: SchoolRecord, quarter: Quarter, today: string): boolean {
  return addPlainDays(quarterEnd(quarter, school.sessionStartsOn), -7) <= today;
}

/** A quarter of this session that has begun. */
export const quarterStarted = (school: SchoolRecord, quarter: Quarter, today: string) => quarterStart(quarter, school.sessionStartsOn) <= today;

/** The next year can start in the last week of this one. */
export const canStartNextYear = (school: SchoolRecord, today: string) => addPlainDays(school.sessionEndsOn, -7) <= today;

/* ------------------------------------------------- strengths and actions */

export type Recommendation = {
  pillarNumber: number;
  severity: "high" | "medium";
  gap: string;
  action: string;
};

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function recommendations(
  state: WorkspaceState,
  schoolId: string,
  pillars: PillarProgress[],
): Recommendation[] {
  return pillars
    .filter((p) => p.score !== null && p.score < 75)
    .sort((a, b) => (a.score ?? 0) - (b.score ?? 0))
    .map((p) => {
      const meta = PILLARS[p.pillarNumber - 1]!;
      const parts = (["delivery", "evidence", "targets"] as const)
        .filter((k) => p.components[k] !== null)
        .sort((a, b) => (p.components[a] ?? 0) - (p.components[b] ?? 0));
      const severity = (p.score ?? 0) < 50 ? "high" : "medium";
      const weakest = parts[0];
      if (weakest === "delivery") {
        const open = p.plannedActivities - p.acceptedActivities;
        return {
          pillarNumber: p.pillarNumber,
          severity,
          gap: `${p.acceptedActivities} of ${count(p.plannedActivities, "planned activity", "planned activities")} accepted`,
          action: `Complete and report the ${count(open, "open activity", "open activities")} in ${meta.shortName}, then obtain mentor acceptance.`,
        };
      }
      if (weakest === "targets") {
        const furthest = [...p.targets]
          .filter((t) => t.target > 0)
          .sort((a, b) => (a.value ?? 0) / a.target - (b.value ?? 0) / b.target)[0]!;
        const unit = furthest.unit === "%" ? "%" : "";
        const show = (n: number) => `${Number(n.toFixed(1))}${unit}`;
        return {
          pillarNumber: p.pillarNumber,
          severity,
          gap: `${furthest.label} is ${show(furthest.value ?? 0)} against ${show(furthest.target)} expected by now`,
          action: `Agree a dated plan to raise ${furthest.label.toLowerCase()} to the quarter target.`,
        };
      }
      const missing = state.evidenceRequirements.filter(
        (r) =>
          r.pillarNumber === p.pillarNumber &&
          !state.evidenceItems.some(
            (e) => e.schoolId === schoolId && e.requirementId === r.id && e.status === "accepted",
          ),
      );
      return {
        pillarNumber: p.pillarNumber,
        severity,
        gap: `${p.acceptedEvidence} of ${count(p.expectedEvidence, "evidence item")} expected by now accepted`,
        action: missing[0]
          ? `Submit “${missing[0].label}” and obtain mentor acceptance.`
          : `Close the remaining ${meta.shortName} evidence reviews.`,
      };
    });
}

/** Blueprint Section 7.6 behind-plan flags for the current quarter. */
export function behindPillars(state: WorkspaceState, schoolId: string) {
  const plan = approvedPlan(state, schoolId);
  if (!plan) return [];
  const quarter = currentQuarter(state, state.schools.find((s) => s.id === schoolId));
  const metrics = computeMetrics(state, schoolId, quarter);
  const targets = areaTargets(plan, quarter);
  return PILLARS.flatMap(({ number }) => {
    const late = state.activities.filter(
      (a) =>
        a.schoolId === schoolId &&
        a.pillarNumber === number &&
        reportDaysLate(state, a, activityReportDue(state, a)) > 5,
    ).length;
    const reasons = new Set<string>();
    if (late >= 2) isPillarBehind({ reportsOverFiveWorkingDaysLate: late, actualScoreValue: null, quarterTargetValue: null }).reasons.forEach((r) => reasons.add(r));
    for (const t of targets.filter((x) => x.pillars.includes(number))) {
      const metric = metrics.find((m) => m.areaKey === t.area)!;
      const flag = isPillarBehind({ reportsOverFiveWorkingDaysLate: 0, actualScoreValue: metric.value, quarterTargetValue: t.target });
      if (flag.behind) reasons.add(`${metric.label} is below 80% of the quarter target.`);
    }
    return reasons.size ? [{ pillarNumber: number, reasons: [...reasons] }] : [];
  });
}
