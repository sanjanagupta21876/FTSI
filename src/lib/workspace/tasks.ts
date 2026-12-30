import { addPlainDays, weekStart } from "@/lib/dates";
import { activeMentorId, approvedPlan, latestScorecard, schoolAudit, schoolMember } from "./selectors";
import type { ActingAs, SchoolTaskRecord, WorkspaceState } from "./types";

const OFFICE: ReadonlyArray<SchoolTaskRecord["role"]> = ["ftsi_admin", "trainer"];
export const isOfficeTask = (t: SchoolTaskRecord) => OFFICE.includes(t.role);

/** Things that happen without a date. Reporting one adds its tasks from the FTSI list. */
export const TASK_EVENTS = [
  { key: "incident", label: "An online safety incident", hint: "Make the student safe first. Save the evidence at school, tell the parents, and report at cybercrime.gov.in or call 1930. Never write incident details here." },
  { key: "trip", label: "A visit or trip", hint: "Added by itself when the Principal approves a visit in Activities." },
  { key: "expert", label: "An outside expert meets students", hint: "A staff member stays present the whole time, online or in person." },
  { key: "purchase", label: "A purchase or room change", hint: "The Principal approves it before any money is spent." },
  { key: "ipr_minor", label: "An IPR filing for a student under 18", hint: "A parent or guardian must agree before filing." },
  { key: "paid_filing", label: "A paid IPR filing", hint: "This is optional. The Principal authorises the payment." },
] as const;
export type TaskEvent = (typeof TASK_EVENTS)[number]["key"];

type RecordLink = { page: string; done: (state: WorkspaceState, task: SchoolTaskRecord) => boolean };
const signed = (state: WorkspaceState, t: SchoolTaskRecord, kind: "baseline" | "endline") => schoolAudit(state, t.schoolId, kind);
const quarterCard = (state: WorkspaceState, t: SchoolTaskRecord) => latestScorecard(state, t.schoolId, t.occurrence as "q1" | "q2" | "q3" | "q4");

/**
 * Tasks that finish by themselves, because the work is a record in the software. Nobody ticks them a second
 * time: they are done when the record says so, and they open the page where the work happens.
 */
const RECORDS: Record<string, RecordLink> = {
  C2: { page: "team", done: (s, t) => !!schoolMember(s, t.schoolId, "coordinator") },
  C3: { page: "team", done: (s, t) => !!activeMentorId(s, t.schoolId) },
  C4: { page: "audit", done: (s, t) => !!signed(s, t, "baseline") },
  C5: { page: "setup", done: (s, t) => (s.schools.find((x) => x.id === t.schoolId)?.launchOn ?? "9999") < s.today },
  C7: { page: "audit", done: (s, t) => signed(s, t, "baseline")?.surveys.length === 3 },
  C8: { page: "audit", done: (s, t) => !!signed(s, t, "baseline")?.signedByMentorAt },
  C9: { page: "audit", done: (s, t) => !!signed(s, t, "baseline")?.signedByPrincipalAt },
  C10: { page: "team", done: (s, t) => new Set(s.schools.find((x) => x.id === t.schoolId)?.pillarLeads.map((l) => l.pillarNumber)).size === 6 },
  C11: { page: "team", done: (s, t) => (s.schools.find((x) => x.id === t.schoolId)?.clubChapters.length ?? 0) >= 4 },
  C14: { page: "plan", done: (s, t) => s.annualPlans.some((p) => p.schoolId === t.schoolId && p.status !== "draft") },
  C15: { page: "calendar", done: (s, t) => s.blockedDates.some((b) => b.schoolId === t.schoolId) },
  C16: { page: "plan", done: (s, t) => !!approvedPlan(s, t.schoolId) },
  C18: { page: "actions", done: (s, t) => s.checkIns.some((c) => c.schoolId === t.schoolId && weekStart(c.heldOn) <= t.dueOn && c.heldOn >= weekStart(t.startsOn)) },
  C19: { page: "actions", done: (s, t) => s.visits.some((v) => v.schoolId === t.schoolId && v.month.slice(0, 7) === t.dueOn.slice(0, 7) && v.status !== "planned") },
  C20: { page: "scorecards", done: (s, t) => (quarterCard(s, t)?.status ?? "draft") !== "draft" },
  C21: { page: "scorecards", done: (s, t) => !!quarterCard(s, t)?.principalSignedAt },
  C24: { page: "audit", done: (s, t) => !!signed(s, t, "endline")?.signedByMentorAt },
  "P1.1a": { page: "audit", done: (s, t) => signed(s, t, "baseline")?.surveys.length === 3 },
  "P2.1a": { page: "audit", done: (s, t) => signed(s, t, "baseline")?.surveys.length === 3 },
};

/** An accepted activity that came from the step finishes the step's tasks. An approved one finishes arranging it. */
function doneByActivity(state: WorkspaceState, t: SchoolTaskRecord): boolean {
  if (!t.code) return false;
  const statuses = state.activities.filter((a) => a.schoolId === t.schoolId && a.stepCode === t.code && String(a.stepOccurrence ?? 1) === t.occurrence).map((a) => a.status);
  if (statuses.includes("accepted")) return true;
  return t.taskId.endsWith("a") && statuses.some((s) => ["approved", "report_due", "report_submitted"].includes(s));
}

export type TaskView = SchoolTaskRecord & { done: boolean; closed: boolean; byRecord: boolean; page?: string; ownerName: string; needsOwner: boolean; overdue: boolean };

export function taskView(state: WorkspaceState, task: SchoolTaskRecord): TaskView {
  const record = RECORDS[task.taskId];
  const byRecord = task.status === "open" && (!!record?.done(state, task) || doneByActivity(state, task));
  const closed = task.status !== "open" || byRecord;
  const owner = state.users.find((u) => u.id === task.ownerId)?.fullName;
  return {
    ...task, byRecord, closed, page: record?.page, done: byRecord || task.status === "done",
    ownerName: owner ?? (isOfficeTask(task) ? "FTSI Operations" : "Needs an owner"),
    needsOwner: !owner && !isOfficeTask(task),
    overdue: !closed && task.dueOn < state.today,
  };
}

const byDate = (a: TaskView, b: TaskView) => a.dueOn.localeCompare(b.dueOn) || Number(b.priority === "High") - Number(a.priority === "High") || a.taskId.localeCompare(b.taskId, "en", { numeric: true });

/** A school's tasks: this person's own, or everyone's. */
export function taskLists(state: WorkspaceState, session: ActingAs, schoolId: string, whole = false) {
  const rows = state.tasks.filter((t) => t.schoolId === schoolId && (whole || t.ownerId === session.userId || (session.role === "ops" && isOfficeTask(t)))).map((t) => taskView(state, t)).sort(byDate);
  const soon = addPlainDays(weekStart(state.today), 7);
  const open = rows.filter((t) => !t.closed);
  return {
    week: open.filter((t) => t.dueOn < soon),
    later: open.filter((t) => t.dueOn >= soon),
    done: rows.filter((t) => t.closed).sort((a, b) => (b.closedAt ?? b.dueOn).localeCompare(a.closedAt ?? a.dueOn)),
  };
}

export const mayClose = (session: ActingAs, t: SchoolTaskRecord) =>
  t.ownerId === session.userId || (session.role === "coordinator" && t.role !== "mentor" && !isOfficeTask(t)) || (session.role === "ops" && isOfficeTask(t));
