import {
  calculateCountMetric,
  calculateRatioMetric,
  calculateWeightedQuizAverage,
  isPillarBehind,
  type CalculatedMetric,
  type ScorecardAreaKey,
} from "@/features/scorecards/calculations";
import {
  calculateOverallProgress,
  calculatePillarProgress,
  type PillarProgress,
} from "@/features/scorecards/pillar-progress";
import { currentStage, stageName } from "@/features/schools/stages";
import { IMPLEMENTATION_STAGES, PILLARS, type StageKey } from "@/lib/constants/pillars";
import { ROLE_META, isInternalRole } from "@/lib/constants/roles";
import { can } from "@/lib/auth/permissions";
import { addPlainDays, addWorkingDays, formatDisplayDate, workingDaysLate } from "@/lib/dates";
import { quarterEnd, quarterOf, yearShare, type Quarter } from "@/lib/programme-year";
import { taskLists } from "./tasks";
import type {
  ActivityRecord,
  ActivityReportRecord,
  AnnualPlanRecord,
  AuditKind,
  BlockedDateRecord,
  SchoolRecord,
  ScorecardSnapshotRecord,
  ActingAs,
  EvidenceItemRecord,
  ImprovementRecord,
  WorkspaceState,
  UserRecord,
} from "./types";

export const currentQuarter = (state: WorkspaceState): Quarter => quarterOf(state.today);

/* ----------------------------------------------------------------- access */

export function sessionUser(state: WorkspaceState, session: ActingAs | null): UserRecord | undefined {
  return session ? state.users.find((u) => u.id === session.userId) : undefined;
}

/** A persona is valid only while its role or membership is still active. */
export function isSessionValid(state: WorkspaceState, session: ActingAs | null): boolean {
  const user = sessionUser(state, session);
  if (!session || !user?.isActive) return false;
  if (isInternalRole(session.role)) return user.internalRoles.includes(session.role);
  return user.memberships.some(
    (m) => m.schoolId === session.schoolId && m.role === session.role && m.status === "active",
  );
}

export function activeMentorId(state: WorkspaceState, schoolId: string): string | undefined {
  return state.mentorAssignments.find(
    (a) =>
      a.schoolId === schoolId &&
      a.status === "active" &&
      a.startsOn <= state.today &&
      (!a.endsOn || a.endsOn >= state.today),
  )?.mentorId;
}

/** Same scope rule as app.my_school_ids(): own school, assigned schools, or Merapath oversight. */
export function canAccessSchool(
  state: WorkspaceState,
  session: ActingAs | null,
  schoolId: string,
): boolean {
  if (!session || !isSessionValid(state, session)) return false;
  if (session.role === "mentor") return activeMentorId(state, schoolId) === session.userId;
  if (isInternalRole(session.role)) return true;
  return session.schoolId === schoolId;
}

export function visibleSchools(state: WorkspaceState, session: ActingAs | null): SchoolRecord[] {
  return state.schools.filter((s) => canAccessSchool(state, session, s.id));
}

export type Persona = ActingAs & { id: string; name: string; label: string; group: string };

export function personaId(session: ActingAs): string {
  return `${session.userId}|${session.role}|${session.schoolId ?? ""}`;
}

export function listPersonas(state: WorkspaceState): Persona[] {
  const personas: Persona[] = [];
  for (const user of state.users) {
    for (const role of user.internalRoles) {
      const session = { userId: user.id, role, schoolId: null };
      personas.push({ ...session, id: personaId(session), name: user.fullName, label: ROLE_META[role].label, group: "Merapath" });
    }
    for (const m of user.memberships) {
      if (m.status !== "active") continue;
      const session = { userId: user.id, role: m.role, schoolId: m.schoolId };
      personas.push({
        ...session,
        id: personaId(session),
        name: user.fullName,
        label: ROLE_META[m.role].label,
        group: state.schools.find((s) => s.id === m.schoolId)?.name ?? "School",
      });
    }
  }
  return personas;
}

export function homePath(session: ActingAs): string {
  return ROLE_META[session.role].defaultPath(session.schoolId ?? undefined);
}

export function schoolMember(state: WorkspaceState, schoolId: string, role: string): UserRecord | undefined {
  return state.users.find((u) =>
    u.memberships.some((m) => m.schoolId === schoolId && m.role === role && m.status === "active"),
  );
}

export function schoolStaff(state: WorkspaceState, schoolId: string): UserRecord[] {
  return state.users.filter((u) =>
    u.memberships.some((m) => m.schoolId === schoolId && m.status === "active"),
  );
}

/* ---------------------------------------------------------------- records */

export function schoolAudit(state: WorkspaceState, schoolId: string, kind: AuditKind = "baseline") {
  return state.audits.find((a) => a.schoolId === schoolId && a.kind === kind);
}

/** The March review opens on 1 March, once the April baseline is agreed. */
export function canStartMarchReview(state: WorkspaceState, school: SchoolRecord): boolean {
  return state.today >= `${school.sessionEndsOn.slice(0, 4)}-03-01` && schoolAudit(state, school.id)?.status === "locked" && !schoolAudit(state, school.id, "endline");
}

export function approvedPlan(state: WorkspaceState, schoolId: string): AnnualPlanRecord | undefined {
  return state.annualPlans.find((p) => p.schoolId === schoolId && p.status === "approved");
}

/** Draft or submitted version, when one exists alongside (or before) the approved plan. */
export function workingPlan(state: WorkspaceState, schoolId: string): AnnualPlanRecord | undefined {
  return state.annualPlans.find(
    (p) => p.schoolId === schoolId && (p.status === "draft" || p.status === "submitted"),
  );
}

export type AcceptedActivity = ActivityRecord & { report: ActivityReportRecord };

export function acceptedActivities(state: WorkspaceState, schoolId: string, until = state.today) {
  return state.activities.filter(
    (a): a is AcceptedActivity =>
      a.schoolId === schoolId &&
      a.status === "accepted" &&
      a.report?.status === "accepted" &&
      a.report.conductedOn <= until,
  );
}

const COMMITTED = new Set(["approved", "report_due", "report_submitted", "accepted"]);

export function schoolHolidays(state: WorkspaceState, schoolId: string) {
  return state.blockedDates.filter((b) => b.schoolId === schoolId && b.kind === "holiday");
}

/** Working days the report is late, or 0 when it is on time or not yet required. */
export function reportDaysLate(state: WorkspaceState, activity: ActivityRecord, dueOn: string): number {
  if (activity.status !== "report_due") return 0;
  return workingDaysLate(dueOn, state.today, schoolHolidays(state, activity.schoolId));
}

/* -------------------------------------------------------------- scorecard */

/** Seven performance areas, year to date at the end of `quarter`. */
export function computeMetrics(state: WorkspaceState, schoolId: string, quarter: Quarter): CalculatedMetric[] {
  const school = state.schools.find((s) => s.id === schoolId);
  const until = quarterEnd(quarter, school?.sessionStartsOn ?? state.today);
  const accepted = acceptedActivities(state, schoolId, until);
  const counts = state.indicators
    .filter((i) => i.schoolId === schoolId && i.quarter <= quarter)
    .sort((a, b) => b.quarter.localeCompare(a.quarter))[0];

  const eligible = (school?.classSections ?? [])
    .filter((c) => c.grade >= 6)
    .map((c) => `${c.grade}${c.section}`);
  const covered = (capsule: 1 | 2) =>
    new Set(accepted.filter((a) => a.capsule === capsule).flatMap((a) => a.sectionsCovered));
  const first = covered(1);
  const second = covered(2);
  const completeSections = eligible.filter((s) => first.has(s) && second.has(s)).length;

  const labs = state.labLogs.filter((l) => l.schoolId === schoolId && l.weekStartsOn <= until);

  return [
    calculateRatioMetric("teacher_competency", "Teacher competency", counts?.certifiedTeachers ?? 0, school?.teacherCount ?? 0),
    calculateWeightedQuizAverage(
      accepted.flatMap((a) =>
        a.report.quizAverage !== undefined && a.report.quizRespondents
          ? [{ quizAverage: a.report.quizAverage, quizRespondents: a.report.quizRespondents }]
          : [],
      ),
    ),
    calculateRatioMetric("cyber_safety_awareness", "Cyber-safety awareness", completeSections, eligible.length),
    calculateCountMetric("ai_in_teaching", "AI in teaching", accepted.filter((a) => a.type === "ai_lesson").length),
    calculateCountMetric("innovation_projects", "Innovation projects", counts?.testedPrototypes ?? 0),
    calculateRatioMetric(
      "lab_utilisation",
      "Lab utilisation",
      labs.reduce((sum, l) => sum + l.used, 0),
      labs.reduce((sum, l) => sum + l.timetabled, 0),
    ),
    calculateCountMetric(
      "industry_engagement",
      "Industry engagement",
      accepted.filter((a) => ["visit", "expert_talk", "mentor_session"].includes(a.type)).length,
    ),
  ];
}

export const AREA_DESCRIPTIONS: Record<ScorecardAreaKey, string> = {
  teacher_competency: "Certified teachers ÷ all teachers",
  student_learning: "Quiz average weighted by respondents",
  cyber_safety_awareness: "Sections that completed both capsules ÷ eligible sections",
  ai_in_teaching: "Accepted AI lessons",
  innovation_projects: "Projects with a tested prototype",
  lab_utilisation: "Lab periods used ÷ timetabled",
  industry_engagement: "Accepted visits, talks and mentor sessions",
};

/**
 * Plan targets that can be compared with a performance area in the same unit. Annual totals are
 * scaled to the quarter; lab utilisation is a rate, so it keeps its full target.
 */
export function areaTargets(plan: AnnualPlanRecord | undefined, quarter: Quarter) {
  const value = (key: string) => plan?.targets.find((t) => t.key === key)?.agreedValue ?? 0;
  const share = yearShare(quarter);
  const targets: Array<{ pillars: number[]; area: ScorecardAreaKey; target: number }> = [
    { pillars: [1, 2], area: "teacher_competency", target: value("p1_teachers_certified") * share },
    { pillars: [2], area: "cyber_safety_awareness", target: value("p2_students_capsules") * share },
    { pillars: [3], area: "lab_utilisation", target: value("p3_lab_utilisation") },
    { pillars: [3], area: "innovation_projects", target: value("p3_tested_prototypes") * share },
    { pillars: [5], area: "industry_engagement", target: (value("p5_industry_visits") + value("p5_expert_talks")) * share },
  ];
  return targets;
}

export function computePillars(state: WorkspaceState, schoolId: string, quarter: Quarter): PillarProgress[] {
  const school = state.schools.find((s) => s.id === schoolId);
  const end = quarterEnd(quarter, school?.sessionStartsOn ?? state.today);
  const until = end < state.today ? end : state.today;
  const metrics = computeMetrics(state, schoolId, quarter);
  const plan = approvedPlan(state, schoolId);
  const targets = areaTargets(plan, quarter);
  const accepted = acceptedActivities(state, schoolId, until);

  return PILLARS.map(({ number }) => {
    const requirements = state.evidenceRequirements.filter((r) => r.pillarNumber === number);
    const acceptedEvidence = requirements.filter((r) =>
      state.evidenceItems.some(
        (e) =>
          e.schoolId === schoolId &&
          e.requirementId === r.id &&
          e.status === "accepted" &&
          e.evidenceOn <= until,
      ),
    ).length;
    return calculatePillarProgress({
      pillarNumber: number,
      acceptedActivities: accepted.filter((a) => a.pillarNumber === number).length,
      plannedActivities: state.activities.filter(
        (a) =>
          a.schoolId === schoolId &&
          a.pillarNumber === number &&
          COMMITTED.has(a.status) &&
          a.plannedOn <= until,
      ).length,
      acceptedEvidence,
      // Nothing is expected before the year plan is approved.
      expectedEvidence: plan ? Math.max(1, Math.round(requirements.length * yearShare(quarter))) : 0,
      targets: plan
        ? targets
            .filter((t) => t.pillars.includes(number))
            .map((t) => {
              const metric = metrics.find((m) => m.areaKey === t.area)!;
              return { label: metric.label, value: metric.value, target: t.target, unit: metric.unit };
            })
        : [],
    });
  });
}

export function liveSnapshot(state: WorkspaceState, schoolId: string, quarter: Quarter): ScorecardSnapshotRecord {
  const pillars = computePillars(state, schoolId, quarter);
  return {
    capturedAt: "",
    metrics: computeMetrics(state, schoolId, quarter),
    pillars,
    overall: calculateOverallProgress(pillars),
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
  return liveSnapshot(state, schoolId, currentQuarter(state));
}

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
  const metrics = computeMetrics(state, schoolId, currentQuarter(state));
  const targets = areaTargets(plan, currentQuarter(state));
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

/* ------------------------------------------------------------ activities */

/** Report deadline: three working days after delivery. A returned report keeps its first deadline. */
export function activityReportDue(state: WorkspaceState, activity: ActivityRecord): string {
  return (
    activity.report?.dueOn ??
    addWorkingDays(activity.plannedOn, 3, schoolHolidays(state, activity.schoolId))
  );
}

export const ACTIVITY_TYPES: Record<ActivityRecord["type"], { label: string; pillars: number[] }> = {
  ai_lesson: { label: "AI lesson", pillars: [1] },
  cyber_capsule: { label: "Cyber-safety capsule", pillars: [2] },
  lab_session: { label: "Innovation lab session", pillars: [3] },
  pitch_workshop: { label: "Startup or IPR workshop", pillars: [4] },
  visit: { label: "Industry or institution visit", pillars: [5] },
  expert_talk: { label: "Expert talk", pillars: [5] },
  mentor_session: { label: "Mentor session", pillars: [5] },
  teacher_training: { label: "Teacher training", pillars: [6] },
  pillar_work: { label: "Other pillar work", pillars: [1, 2, 3, 4, 5, 6] },
};

/** Where an activity sits in Design → Plan → Implement → Record → Improve (0–4). */
export function cyclePosition(activity: ActivityRecord): number {
  switch (activity.status) {
    case "draft":
      return 0;
    case "submitted":
      return 1;
    case "approved":
    case "report_due":
      return activity.report?.status === "returned" ? 3 : 2;
    case "report_submitted":
      return 3;
    case "accepted":
      return 4;
    default:
      return -1;
  }
}

export type ActivityNext = { who: string; need: string };

/** What an activity needs now and who does it. Null when nothing is left to do. */
export function activityNext(state: WorkspaceState, a: ActivityRecord): ActivityNext | null {
  const name = (id: string | null | undefined, fallback: string) => state.users.find((u) => u.id === id)?.fullName ?? fallback;
  const teacher = name(a.teacherId, "The teacher");
  const mentor = name(activeMentorId(state, a.schoolId), "The mentor");
  const improvement = state.improvements.find((i) => i.activityId === a.id);
  switch (a.status) {
    case "draft":
      return { who: teacher, need: a.returnReason ? "Change the plan and submit it again." : "Finish the plan and submit it to the Principal." };
    case "submitted":
      return { who: schoolMember(state, a.schoolId, "principal")?.fullName ?? "The Principal", need: "Approve this plan, or return it with a reason." };
    case "approved":
      return { who: teacher, need: `Hold the activity on ${formatDisplayDate(a.plannedOn)}. The report opens that day.` };
    case "report_due":
      return { who: teacher, need: `${a.report?.status === "returned" ? "Correct the report" : "Send the report"} by ${formatDisplayDate(activityReportDue(state, a))}.` };
    case "report_submitted":
      return { who: mentor, need: "Check the report. Accept it, or return it with a reason." };
    case "accepted":
      if (!improvement) return { who: `${teacher} or ${mentor}`, need: "Write one change for next time." };
      return improvement.agreedAt ? null : { who: improvement.proposedSide === "mentor" ? teacher : mentor, need: "Agree the change for next time, or write a better one." };
    default:
      return null;
  }
}

/** The change this school agreed the last time it did this step, or this type of activity. */
export function lastImprovement(state: WorkspaceState, schoolId: string, type: ActivityRecord["type"], stepCode?: string): ImprovementRecord | undefined {
  return state.improvements
    .filter((i) => i.schoolId === schoolId && i.agreedAt && (stepCode ? i.stepCode === stepCode : i.type === type && type !== "pillar_work"))
    .sort((a, b) => (b.agreedAt ?? "").localeCompare(a.agreedAt ?? ""))[0];
}

/* ---------------------------------------------------------------- stages */

export type StageProgress = { key: StageKey; status: "done" | "current" | "upcoming"; detail: string };

export function schoolStages(state: WorkspaceState, schoolId: string): StageProgress[] {
  const school = state.schools.find((s) => s.id === schoolId);
  const accepted = acceptedActivities(state, schoolId);
  const number = (types: ActivityRecord["type"][]) => accepted.filter((a) => types.includes(a.type)).length;
  const audit = schoolAudit(state, schoolId);
  const plan = approvedPlan(state, schoolId);
  const draftPlan = workingPlan(state, schoolId);
  const released = new Set(
    state.scorecards.filter((s) => s.schoolId === schoolId && s.status === "released").map((s) => s.period),
  ).size;
  const mandatory = (school?.onboardingItems ?? []).filter((i) => i.isMandatory);
  const complete = mandatory.filter((i) => i.status === "completed").length;
  const trained = number(["teacher_training"]);
  const engaged = number(["ai_lesson", "cyber_capsule"]);
  const connected = number(["visit", "expert_talk", "mentor_session"]);
  const built = number(["lab_session", "pitch_workshop"]);

  const facts: Record<StageKey, { done: boolean; detail: string }> = {
    register: { done: !!school && !["prospect", "onboarding"].includes(school.status), detail: `${complete}/${mandatory.length} setup items` },
    audit: { done: audit?.status === "locked", detail: audit ? (audit.status === "locked" ? "Baseline locked" : `${audit.answers.length}/18 answered`) : "Not started" },
    plan: { done: !!plan, detail: plan ? `Version ${plan.version} approved` : draftPlan ? `Version ${draftPlan.version} ${draftPlan.status}` : "Not started" },
    train: { done: trained > 0, detail: `${trained} accepted` },
    engage: { done: engaged > 0, detail: `${engaged} accepted` },
    connect: { done: connected > 0, detail: `${connected} accepted` },
    build: { done: built > 0, detail: `${built} accepted` },
    assess: { done: released === 4, detail: `${released}/4 scorecards released` },
  };
  const currentKey = currentStage((key) => facts[key].done)?.key;
  return IMPLEMENTATION_STAGES.map(({ key }) => ({
    key,
    status: facts[key].done ? "done" : key === currentKey ? "current" : "upcoming",
    detail: facts[key].detail,
  }));
}

export function currentStageName(state: WorkspaceState, schoolId: string): string {
  const stages = schoolStages(state, schoolId);
  return stageName((key) => stages.some((s) => s.key === key && s.status === "done"));
}

/* -------------------------------------------------------------- evidence */

export type EvidenceState = "accepted" | "added" | "returned" | "missing";

/** Best status per checklist item: accepted beats in review, which beats returned. */
export function evidenceStatus(state: WorkspaceState, schoolId: string, requirementId: string): EvidenceState {
  const statuses = state.evidenceItems
    .filter((e) => e.schoolId === schoolId && e.requirementId === requirementId)
    .map((e) => e.status);
  return (["accepted", "added", "returned"] as const).find((s) => statuses.includes(s)) ?? "missing";
}

export function evidenceSummary(state: WorkspaceState, schoolId: string) {
  const summary: Record<EvidenceState, number> & { total: number } = { accepted: 0, added: 0, returned: 0, missing: 0, total: 0 };
  for (const r of state.evidenceRequirements) {
    summary[evidenceStatus(state, schoolId, r.id)] += 1;
    summary.total += 1;
  }
  return summary;
}

/* ------------------------------------------------------- work and support */

export function schoolWorkload(state: WorkspaceState, schoolId: string) {
  const activities = state.activities.filter((a) => a.schoolId === schoolId);
  const due = activities.filter((a) => a.status === "report_due");
  const overdue = due.filter((a) => reportDaysLate(state, a, activityReportDue(state, a)) > 0);
  return {
    reportsDue: due.length,
    reportsOverdue: overdue.length,
    reportsToReview: activities.filter((a) => a.status === "report_submitted").length,
    evidenceToReview: state.evidenceItems.filter((e) => e.schoolId === schoolId && e.status === "added").length,
    evidenceReturned: state.evidenceItems.filter((e) => e.schoolId === schoolId && e.status === "returned").length,
    activitiesToApprove: activities.filter((a) => a.status === "submitted").length,
    plansToApprove: state.annualPlans.filter((p) => p.schoolId === schoolId && p.status === "submitted").length,
    openActions: state.actions.filter((a) => a.schoolId === schoolId && a.status === "open").length,
    overdueActions: state.actions.filter((a) => a.schoolId === schoolId && a.status === "open" && a.dueOn < state.today).length,
    openRecovery: state.recoveryPlans.filter((r) => r.schoolId === schoolId && r.status === "open").length,
  };
}

/** Higher means the mentor should call sooner. */
export function supportNeed(state: WorkspaceState, schoolId: string): number {
  const w = schoolWorkload(state, schoolId);
  return w.reportsOverdue * 3 + w.overdueActions * 2 + w.openRecovery * 2 + w.reportsToReview + w.evidenceToReview + behindPillars(state, schoolId).length * 2;
}

export type Task = { id: string; title: string; detail: string; href: string; dueOn?: string; overdue?: boolean; action?: string };

/** Items the current persona has to act on in one school. */
export function schoolTasks(state: WorkspaceState, session: ActingAs, schoolId: string): Task[] {
  const base = `/school/${schoolId}`;
  const tasks: Task[] = [];
  const { role, userId } = session;
  const audit = schoolAudit(state, schoolId);

  if (role === "principal") {
    for (const p of state.annualPlans.filter((x) => x.schoolId === schoolId && x.status === "submitted"))
      tasks.push({ id: p.id, title: `Decide year plan version ${p.version}`, action: "Review", detail: "Submitted for approval", href: `${base}/approvals` });
    for (const a of state.activities.filter((x) => x.schoolId === schoolId && x.status === "submitted"))
      tasks.push({ id: a.id, title: `Decide activity: ${a.title}`, action: "Review", detail: "Submitted for approval", href: `${base}/activities/${a.id}`, dueOn: a.plannedOn });
    for (const s of state.scorecards.filter((x) => x.schoolId === schoolId && x.status === "ready" && !x.principalSignedAt))
      tasks.push({ id: s.id, title: `Review and sign the ${s.period.toUpperCase()} scorecard`, action: "Sign", detail: "Prepared by the coordinator", href: `${base}/scorecards/${s.period}` });
    for (const v of state.visits.filter((x) => x.schoolId === schoolId && x.status === "held"))
      tasks.push({ id: v.id, title: "Agree the monthly visit notes", action: "Review", detail: "Recorded by the mentor", href: `${base}/actions` });
    if (audit && audit.status !== "locked" && audit.answers.length === 18 && !audit.signedByPrincipalAt)
      tasks.push({ id: audit.id, title: "Sign the readiness audit", action: "Sign", detail: "All questions answered", href: `${base}/audit` });
  }
  if (role === "coordinator") {
    if (audit?.status === "draft")
      tasks.push({ id: audit.id, title: "Complete the readiness audit", action: "Continue", detail: `${audit.answers.length} of 18 answered`, href: `${base}/audit`, dueOn: audit.dueOn, overdue: audit.dueOn < state.today });
    const draft = state.annualPlans.find((p) => p.schoolId === schoolId && p.status === "draft");
    if (draft) tasks.push({ id: draft.id, title: `Finish year plan version ${draft.version}`, action: "Continue", detail: draft.returnReason ? "Returned by the Principal" : "Draft", href: `${base}/plan` });
  }
  if (role === "coordinator" || role === "pillar_lead" || role === "teacher") {
    for (const a of state.activities.filter((x) => x.schoolId === schoolId && (role === "coordinator" || x.teacherId === userId))) {
      if (a.status === "report_due") {
        const dueOn = activityReportDue(state, a);
        tasks.push({ id: a.id, title: `Submit report: ${a.title}`, action: "Report", detail: a.report?.status === "returned" ? "Returned by the mentor" : "Report due", href: `${base}/activities/${a.id}`, dueOn, overdue: dueOn < state.today });
      } else if (a.status === "accepted" && state.improvements.some((i) => i.activityId === a.id && !i.agreedAt && i.proposedSide === "mentor")) {
        tasks.push({ id: a.id, title: `Agree one change for next time: ${a.title}`, action: "Open", detail: "Proposed by the mentor", href: `${base}/activities/${a.id}` });
      } else if (a.status === "draft") {
        tasks.push({ id: a.id, title: `Finish draft: ${a.title}`, action: "Continue", detail: a.returnReason ? "Returned by the Principal" : "Draft", href: `${base}/activities/${a.id}/edit`, dueOn: a.plannedOn });
      }
    }
    if (role !== "teacher")
      for (const e of state.evidenceItems.filter((x) => x.schoolId === schoolId && x.status === "returned"))
        tasks.push({ id: e.id, title: `Correct evidence: ${e.title}`, action: "Correct", detail: "Returned by the mentor", href: `${base}/evidence#${e.requirementId}` });
  }
  for (const a of state.actions.filter((x) => x.schoolId === schoolId && x.status === "open" && x.ownerId === userId))
    tasks.push({ id: a.id, title: a.title, detail: "Improvement action", href: `${base}/actions`, dueOn: a.dueOn, overdue: a.dueOn < state.today });

  // The year's tasks join the same list once they are due. A page that is already on the list is not named twice.
  const pages = new Set(tasks.map((t) => t.href.split(/[#?]/)[0]));
  const steps = new Set<string>();
  for (const t of taskLists(state, session, schoolId).week) {
    const href = t.page ? `${base}/${t.page}` : `${base}/tasks#${t.id}`;
    if ((t.page && pages.has(href)) || steps.has(t.page ?? t.id)) continue;
    steps.add(t.page ?? t.id);
    tasks.push({ id: t.id, title: t.title, detail: PILLARS[t.pillarNumber - 1]?.shortName ?? "Year plan", href, dueOn: t.dueOn, overdue: t.overdue });
  }

  return tasks.sort(
    (a, b) => Number(!!b.overdue) - Number(!!a.overdue) || (a.dueOn ?? "9999").localeCompare(b.dueOn ?? "9999"),
  );
}

/** Everything on the principal's Approvals page. */
export function pendingApprovals(state: WorkspaceState, schoolId: string): number {
  const w = schoolWorkload(state, schoolId);
  return w.activitiesToApprove + w.plansToApprove + state.scorecards.filter((s) => s.schoolId === schoolId && s.status === "ready" && !s.principalSignedAt).length;
}

/** Reports and evidence waiting for this mentor, across their schools. */
export function pendingReviews(state: WorkspaceState, session: ActingAs): number {
  return visibleSchools(state, session).reduce((n, s) => {
    const w = schoolWorkload(state, s.id);
    return n + w.reportsToReview + w.evidenceToReview;
  }, 0);
}

/* ------------------------------------------------------------- role homes */

export const WEEK_TASK_LIMIT = 7;

/** The first tasks to do, already sorted by overdue and then due date, and how many there are in all. */
export function weekTasks(tasks: Task[]): { shown: Task[]; total: number } {
  return { shown: tasks.slice(0, WEEK_TASK_LIMIT), total: tasks.length };
}

/** Today's and the next activities this person runs, soonest first. */
export function myUpcoming(state: WorkspaceState, session: ActingAs, schoolId: string, limit = 3): ActivityRecord[] {
  return state.activities
    .filter((a) => a.schoolId === schoolId && a.teacherId === session.userId && ["submitted", "approved"].includes(a.status) && a.plannedOn >= state.today)
    .sort((a, b) => a.plannedOn.localeCompare(b.plannedOn) || a.startTime.localeCompare(b.startTime))
    .slice(0, limit);
}

export type Waiting = { id: string; title: string; who: string; href: string };

/** Work the school has handed over: who has to act, by name. */
export function waitingForOthers(state: WorkspaceState, schoolId: string): Waiting[] {
  const base = `/school/${schoolId}`;
  const principal = schoolMember(state, schoolId, "principal")?.fullName ?? "Principal";
  const mentor = state.users.find((u) => u.id === activeMentorId(state, schoolId))?.fullName ?? "Mentor";
  const rows: Waiting[] = [];
  for (const p of state.annualPlans.filter((x) => x.schoolId === schoolId && x.status === "submitted"))
    rows.push({ id: p.id, title: `Approve year plan version ${p.version}`, who: principal, href: `${base}/plan` });
  for (const a of state.activities.filter((x) => x.schoolId === schoolId)) {
    if (a.status === "submitted") rows.push({ id: a.id, title: `Approve: ${a.title}`, who: principal, href: `${base}/activities/${a.id}` });
    if (a.status === "report_submitted") rows.push({ id: a.id, title: `Check report: ${a.title}`, who: mentor, href: `${base}/activities/${a.id}` });
  }
  for (const s of state.scorecards.filter((x) => x.schoolId === schoolId && x.status === "ready")) {
    const href = `${base}/scorecards/${s.period}`;
    if (!s.principalSignedAt) rows.push({ id: `${s.id}-p`, title: `Sign the ${s.period.toUpperCase()} scorecard`, who: principal, href });
    if (!s.mentorSignedAt) rows.push({ id: `${s.id}-m`, title: `Sign the ${s.period.toUpperCase()} scorecard`, who: mentor, href });
  }
  for (const v of state.visits.filter((x) => x.schoolId === schoolId && x.status === "held"))
    rows.push({ id: v.id, title: "Agree the monthly visit notes", who: principal, href: `${base}/actions` });
  const evidence = state.evidenceItems.filter((e) => e.schoolId === schoolId && e.status === "added").length;
  if (evidence) rows.push({ id: "evidence", title: `Check ${count(evidence, "evidence item")}`, who: mentor, href: `${base}/evidence` });
  return rows;
}

export type Problem = { id: string; title: string; detail: string; href: string };

/** What needs attention in a school, most urgent first. */
export function schoolProblems(state: WorkspaceState, schoolId: string, limit = 3): Problem[] {
  const base = `/school/${schoolId}`;
  const w = schoolWorkload(state, schoolId);
  const rows: Problem[] = [];
  if (w.reportsOverdue) rows.push({ id: "reports", title: `${count(w.reportsOverdue, "activity report")} overdue`, detail: "Reports are due three working days after an activity.", href: `${base}/activities` });
  if (w.overdueActions) rows.push({ id: "actions", title: `${count(w.overdueActions, "improvement action")} overdue`, detail: "Agree a new date or close it.", href: `${base}/actions` });
  for (const b of behindPillars(state, schoolId))
    rows.push({ id: `pillar-${b.pillarNumber}`, title: `${PILLARS[b.pillarNumber - 1]!.name} is behind plan`, detail: b.reasons[0]!, href: `${base}/pillars/${b.pillarNumber}` });
  if (w.evidenceReturned) rows.push({ id: "evidence", title: `${count(w.evidenceReturned, "evidence item")} returned`, detail: "The mentor asked for a correction.", href: `${base}/evidence` });
  return rows.slice(0, limit);
}

/** The single best reason for a mentor to open a school now, and what to do there. */
/** A pillar's activities in the month of a visit: how many were agreed, and how many were done and reported. */
export function visitCounts(state: WorkspaceState, schoolId: string, month: string, pillarNumber: number) {
  const rows = state.activities.filter((a) => a.schoolId === schoolId && a.pillarNumber === pillarNumber && a.plannedOn.slice(0, 7) === month.slice(0, 7) && !["draft", "submitted", "cancelled"].includes(a.status));
  return { planned: rows.length, done: rows.filter((a) => a.report && a.report.status !== "returned").length };
}

type HelpTopic = { schoolId: string; activityId?: string; pillarNumber?: number };

export function helpThread(state: WorkspaceState, about: HelpTopic) {
  return state.helpMessages.filter((h) => h.schoolId === about.schoolId && h.activityId === about.activityId && h.pillarNumber === about.pillarNumber);
}

/** Questions from a school that the mentor has not answered yet, oldest first. */
export function openQuestions(state: WorkspaceState, schoolId: string) {
  const last = new Map(state.helpMessages.filter((h) => h.schoolId === schoolId).map((h) => [h.activityId ?? h.pillarNumber, h]));
  return [...last.values()].filter((h) => h.side === "school").map((h) => ({
    ...h,
    about: h.activityId ? state.activities.find((a) => a.id === h.activityId)?.title ?? "An activity" : PILLARS[(h.pillarNumber ?? 1) - 1]!.name,
    href: `/school/${schoolId}/${h.activityId ? `activities/${h.activityId}` : `pillars/${h.pillarNumber}`}`,
  }));
}

export type ReviewItem = { kind: "report"; id: string; schoolId: string; at: string; activity: ActivityRecord } | { kind: "evidence"; id: string; schoolId: string; at: string; item: EvidenceItemRecord };

/** Reports and evidence waiting for this mentor, oldest first. */
export function reviewQueue(state: WorkspaceState, session: ActingAs): ReviewItem[] {
  const ids = new Set(visibleSchools(state, session).map((s) => s.id));
  return [
    ...state.activities.filter((a) => ids.has(a.schoolId) && a.status === "report_submitted").map((a) => ({ kind: "report" as const, id: a.id, schoolId: a.schoolId, at: a.report?.submittedAt ?? a.plannedOn, activity: a })),
    ...state.evidenceItems.filter((e) => ids.has(e.schoolId) && e.status === "added").map((e) => ({ kind: "evidence" as const, id: e.id, schoolId: e.schoolId, at: e.sentAt ?? e.evidenceOn, item: e })),
  ].sort((a, b) => a.at.localeCompare(b.at));
}

export function mentorNextAction(state: WorkspaceState, schoolId: string): { reason: string; action: string; href: string } {
  const own = `/mentor/schools/${schoolId}`;
  const w = schoolWorkload(state, schoolId);
  const toReview = w.reportsToReview + w.evidenceToReview;
  const behind = behindPillars(state, schoolId);
  const audit = schoolAudit(state, schoolId);
  const question = openQuestions(state, schoolId)[0];
  if (question) return { reason: `Help needed: ${question.about}`, action: "Answer", href: question.href };
  if (w.reportsOverdue) return { reason: `${count(w.reportsOverdue, "report")} overdue`, action: "Call the coordinator", href: `${own}/check-ins/new` };
  if (w.overdueActions) return { reason: `${count(w.overdueActions, "agreed action")} overdue`, action: "Follow up", href: own };
  if (behind.length) return { reason: `${PILLARS[behind[0]!.pillarNumber - 1]!.name} is behind plan`, action: "Plan support", href: own };
  if (toReview) return { reason: `${count(toReview, "record")} waiting for your review`, action: "Review", href: "/mentor/reviews" };
  if (audit && audit.status !== "locked") return { reason: "Readiness audit isn't agreed yet", action: "Open audit", href: `/school/${schoolId}/audit` };
  return { reason: "Nothing urgent", action: "Open", href: own };
}

export type LevelSet = { label: string; levels: number[] };

/** Agreed pillar levels, 1 to 4. Empty until the April readiness audit is signed by both sides. */
export function agreedLevels(state: WorkspaceState, schoolId: string): LevelSet[] {
  const audit = schoolAudit(state, schoolId);
  if (audit?.status !== "locked") return [];
  const levels = (a: typeof audit) => PILLARS.map((p) => a.pillarLevels[p.number]?.level ?? 1);
  const march = schoolAudit(state, schoolId, "endline");
  return [{ label: "April", levels: levels(audit) }, ...(march?.status === "locked" ? [{ label: "March", levels: levels(march) }] : [])];
}

/** Decisions and follow-ups for one FTSI office role, using only pages that role can open. */
export function officeTasks(state: WorkspaceState, role: ActingAs["role"]): Task[] {
  const name = (id: string | null) => state.schools.find((s) => s.id === id)?.name ?? "FTSI";
  const person = (id: string) => state.users.find((u) => u.id === id)?.fullName ?? "";
  const tasks: Task[] = [];
  if (role === "programme") {
    for (const s of state.scorecards.filter((x) => x.status === "signed"))
      tasks.push({ id: s.id, title: `Release the ${s.period.toUpperCase()} scorecard`, detail: `${name(s.schoolId)}. Signed by the Principal and mentor`, href: "/admin/scorecards", action: "Review" });
    for (const a of state.mentorAssignments.filter((x) => x.status === "proposed"))
      tasks.push({ id: a.id, title: `Decide the mentor for ${name(a.schoolId)}`, detail: `${person(a.mentorId)} is proposed`, href: "/admin/mentors", action: "Decide" });
  }
  if (role === "ops") {
    for (const s of state.schools) {
      const mentor = activeMentorId(state, s.id) ?? state.mentorAssignments.find((a) => a.schoolId === s.id && a.status === "proposed")?.mentorId;
      if (!mentor && s.status !== "closed") tasks.push({ id: `mentor-${s.id}`, title: `Propose a mentor for ${s.name}`, detail: "No mentor yet", href: "/admin/mentors", action: "Propose" });
      const open = s.onboardingItems.filter((i) => i.isMandatory && i.status !== "completed").length;
      if (s.status === "onboarding") tasks.push({ id: `setup-${s.id}`, title: `Finish setup for ${s.name}`, detail: open ? `${count(open, "required item")} open` : "Ready to activate", href: `/admin/schools/${s.id}`, action: "Continue" });
    }
  }
  if (role === "admin" || role === "ops") {
    for (const r of state.registrations.filter((x) => x.status === "new"))
      tasks.push({ id: r.id, title: `Contact ${r.schoolName}`, detail: `Registered from ${r.city}`, href: `/admin/registrations/${r.id}`, action: "Open" });
    const pending = state.invitations.filter((i) => ["prepared", "pending", "expired"].includes(i.status));
    if (pending.length) tasks.push({ id: "invitations", title: `Follow up ${count(pending.length, "invitation")}`, detail: pending.map((i) => i.fullName).join(", "), href: "/admin/users", action: "Open" });
  }
  return tasks;
}

/** Schools with a reason to act, the most in need first. */
export function schoolsNeedingAttention(state: WorkspaceState) {
  return state.schools
    .map((school) => {
      const w = schoolWorkload(state, school.id);
      const behind = behindPillars(state, school.id).length;
      const audit = schoolAudit(state, school.id);
      const reasons = [
        w.reportsOverdue && `${count(w.reportsOverdue, "report")} overdue`,
        behind && `${count(behind, "pillar")} behind plan`,
        w.overdueActions && `${count(w.overdueActions, "action")} overdue`,
        school.status === "onboarding" && "Setup not complete",
        school.status === "active" && audit?.status !== "locked" && "Readiness audit not agreed",
      ].filter((x): x is string => !!x);
      return { school, reasons, need: supportNeed(state, school.id) };
    })
    .filter((r) => r.reasons.length)
    .sort((a, b) => b.need - a.need);
}

export type ActivityGroup = "todo" | "upcoming" | "done" | "other";

/** Which Activities tab a record belongs to for this person. "other" appears under All only. */
export function activityGroup(activity: ActivityRecord, session: ActingAs, today: string): ActivityGroup {
  const { status } = activity;
  if (session.role === "principal" && status === "submitted") return "todo";
  if (session.role === "mentor" && status === "report_submitted") return "todo";
  if ((status === "draft" || status === "report_due") && (session.role === "coordinator" || (!isInternalRole(session.role) && activity.teacherId === session.userId))) return "todo";
  if (["report_submitted", "accepted", "cancelled"].includes(status)) return "done";
  return activity.plannedOn >= today ? "upcoming" : "other";
}

/* ----------------------------------------------------- rules both modes use */

export function leadsPillar(school: SchoolRecord, userId: string, pillarNumber: number | null): boolean {
  return school.pillarLeads.some((l) => l.userId === userId && l.pillarNumber === pillarNumber);
}

/** Coordinators act on every activity; pillar leads on their pillars; teachers on their own. */
export function canWorkOnActivity(state: WorkspaceState, session: ActingAs | null, activity: Pick<ActivityRecord, "schoolId" | "teacherId" | "pillarNumber">): boolean {
  if (!session || !can(session.role, "activity.create") || !canAccessSchool(state, session, activity.schoolId)) return false;
  if (session.role === "coordinator" || activity.teacherId === session.userId) return true;
  const school = state.schools.find((s) => s.id === activity.schoolId);
  return session.role === "pillar_lead" && !!school && leadsPillar(school, session.userId, activity.pillarNumber);
}

export function blockedDateFor(state: WorkspaceState, schoolId: string, on: string): BlockedDateRecord | undefined {
  return state.blockedDates.find((b) => b.schoolId === schoolId && on >= b.startsOn && on <= b.endsOn);
}

/** Highest attendance an activity can report, from the aggregate class-section counts. */
export function sectionTotals(school: SchoolRecord, sections: string[]) {
  const rows = school.classSections.filter((c) => sections.includes(`${c.grade}${c.section}`));
  return {
    girls: rows.reduce((sum, c) => sum + c.girlsCount, 0),
    boys: rows.reduce((sum, c) => sum + c.boysCount, 0),
  };
}

/** A quarter can be prepared once it has entered its final week. */
export function canPrepareQuarter(school: SchoolRecord, quarter: Quarter, today: string): boolean {
  return addPlainDays(quarterEnd(quarter, school.sessionStartsOn), -7) <= today;
}
