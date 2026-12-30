import { addWorkingDays, workingDaysLate } from "@/lib/dates";
import { quarterOf, type Quarter } from "@/lib/programme-year";
import type { ActivityRecord, ActivityReportRecord, AnnualPlanRecord, SchoolRecord, WorkspaceState } from "./types";

/** Small questions about the records that both the screens and the scorecard calculation ask. */

/** The quarter a school is in. After the session ends it stays in Q4 until the next year is started. */
export function currentQuarter(state: WorkspaceState, school?: Pick<SchoolRecord, "sessionStartsOn" | "sessionEndsOn">): Quarter {
  if (school && state.today > school.sessionEndsOn) return "q4";
  if (school && state.today < school.sessionStartsOn) return "q1";
  return quarterOf(state.today);
}

export function approvedPlan(state: WorkspaceState, schoolId: string): AnnualPlanRecord | undefined {
  return state.annualPlans.find((p) => p.schoolId === schoolId && p.status === "approved");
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

export function schoolHolidays(state: WorkspaceState, schoolId: string) {
  return state.blockedDates.filter((b) => b.schoolId === schoolId && b.kind === "holiday");
}

/** Working days the report is late, or 0 when it is on time or not yet required. */
export function reportDaysLate(state: WorkspaceState, activity: ActivityRecord, dueOn: string): number {
  if (activity.status !== "report_due") return 0;
  return workingDaysLate(dueOn, state.today, schoolHolidays(state, activity.schoolId));
}

/** Report deadline: three working days after delivery. A returned report keeps its first deadline. */
export function activityReportDue(state: WorkspaceState, activity: ActivityRecord): string {
  return (
    activity.report?.dueOn ??
    addWorkingDays(activity.plannedOn, 3, schoolHolidays(state, activity.schoolId))
  );
}

