import { addPlainDays } from "@/lib/dates";
import { sessionMonth, stepRecord } from "@/lib/workspace/plan-steps";
import { activeMentorId, approvedPlan, schoolMember } from "@/lib/workspace/selectors";
import type { TaskEvent } from "@/lib/workspace/tasks";
import type { SchoolRecord, SchoolTaskRecord, TaskRole, WorkspaceState } from "@/lib/workspace/types";
import templates from "./seed/task-templates.json";

type Occurrence = { k: string; m0?: number; m1?: number; d?: number; d0?: number; d1?: number };
type Template = {
  taskId: string; pillarNumber: number; code?: string; title: string; output: string; role: string; repeats: string; priority: string;
  dependsOn?: string; classGroup: string; event?: string; days?: number; occurrences: Occurrence[];
};
const TEMPLATES = templates as Template[];

function occurrenceDates(school: SchoolRecord, o: Occurrence): { starts: string; due: string } {
  if (o.d0 !== undefined) return { starts: addPlainDays(school.sessionStartsOn, o.d0), due: addPlainDays(school.sessionStartsOn, o.d1 ?? o.d0) };
  const last = o.m1 ?? 0;
  return { starts: sessionMonth(school, o.m0 ?? 0), due: o.d ? addPlainDays(sessionMonth(school, last), o.d - 1) : addPlainDays(sessionMonth(school, last + 1), -1) };
}

function defaultOwner(state: WorkspaceState, school: SchoolRecord, role: string, pillarNumber: number): string | undefined {
  if (role === "principal") return schoolMember(state, school.id, "principal")?.id;
  if (role === "coordinator" || role === "student") return schoolMember(state, school.id, "coordinator")?.id;
  if (role === "pillar_lead" || role === "teacher") return school.pillarLeads.find((l) => l.pillarNumber === pillarNumber)?.userId;
  if (role === "mentor") return activeMentorId(state, school.id) ?? undefined;
  return undefined;
}

function make(state: WorkspaceState, school: SchoolRecord, t: Template, occurrence: string, startsOn: string, dueOn: string): SchoolTaskRecord {
  return {
    id: `t-${school.id}-${t.taskId}-${occurrence}`, schoolId: school.id, taskId: t.taskId, occurrence, pillarNumber: t.pillarNumber, code: t.code, title: t.title, output: t.output,
    role: t.role as TaskRole, priority: t.priority, dependsOn: t.dependsOn, startsOn, dueOn, ownerId: defaultOwner(state, school, t.role, t.pillarNumber), ownerChosen: false, status: "open", history: [],
  };
}

const latest = (a: string, b: string) => (a > b ? a : b);
const earliest = (a: string, b: string) => (a < b ? a : b);

/** The same rules as app.refresh_tasks() in the database. It can run any number of times. */
export function refreshTasks(state: WorkspaceState, schoolId: string, now: string): void {
  const school = state.schools.find((s) => s.id === schoolId);
  if (school?.status !== "active") return;
  const started = latest(school.registeredOn, school.sessionStartsOn);
  const known = new Set(state.tasks.filter((t) => t.schoolId === schoolId).map((t) => `${t.taskId}|${t.occurrence}`));
  const add = (t: Template, occurrence: string, startsOn: string, dueOn: string) => {
    if (known.has(`${t.taskId}|${occurrence}`)) return;
    known.add(`${t.taskId}|${occurrence}`);
    state.tasks.push(make(state, school, t, occurrence, startsOn, dueOn));
  };
  const late = (due: string) => (due < started ? earliest(addPlainDays(started, 30), school.sessionEndsOn) : due);

  for (const t of TEMPLATES)
    for (const o of t.occurrences) {
      const { starts, due } = occurrenceDates(school, o);
      if (t.occurrences.length > 1 && due < started) continue;
      if (t.occurrences.length > 1 && t.repeats !== "once" && t.repeats !== "on_event" && starts > addPlainDays(state.today, 14)) continue;
      add(t, o.k, latest(starts, started), t.days ? addPlainDays(started, t.days) : late(due));
    }

  const coming = state.activities.filter((a) => a.schoolId === schoolId && ["approved", "report_due"].includes(a.status) && a.plannedOn >= state.today).sort((a, b) => a.plannedOn.localeCompare(b.plannedOn));
  for (const a of coming)
    for (const t of TEMPLATES) {
      const visit = a.type === "visit", talk = a.type === "expert_talk";
      if ((t.event === "trip" && visit) || (t.event === "expert" && (talk || a.type === "mentor_session"))) add(t, `activity:${a.id}`, state.today, a.plannedOn);
      if (t.event === "after_visit" && (visit || talk)) add(t, `activity:${a.id}`, state.today, addPlainDays(a.plannedOn, 5));
      if (t.event === "project" && t.pillarNumber === a.pillarNumber) {
        const [from = 0, to = 0] = t.classGroup.split(/[–-]/).map(Number);
        if (a.sectionsCovered.some((c) => Number.parseInt(c, 10) >= from && Number.parseInt(c, 10) <= to)) add(t, "1", state.today, addPlainDays(a.plannedOn, 7));
      }
    }

  const plan = approvedPlan(state, schoolId);
  const template = new Map(TEMPLATES.map((t) => [t.taskId, t]));
  const nameOf = (id: string | undefined) => state.users.find((u) => u.id === id)?.fullName ?? "";
  const single = (t: Template) => t.repeats === "once" || t.repeats === "on_event";
  for (const task of state.tasks) {
    const t = template.get(task.taskId);
    if (task.schoolId !== schoolId || !t) continue;
    const note = (text: string) => task.history.push({ at: now, text });
    if (t.code) {
      const o = t.occurrences.find((x) => x.k === task.occurrence);
      const step = stepRecord(plan, { code: t.code, occurrence: single(t) ? Number(task.occurrence) : 1 });
      if (step?.status === "not_this_year" && task.status === "open") {
        Object.assign(task, { status: "not_needed", reason: `Not this year: ${step.reason}`, closedByPlan: true, closedAt: now });
        note("Closed by the year plan");
      } else if (task.closedByPlan && step?.status !== "not_this_year") {
        Object.assign(task, { status: "open", reason: undefined, closedByPlan: false, closedAt: undefined });
        note("Opened again by the year plan");
      }
      if (task.status === "open" && o) {
        const letter = task.taskId.slice(-1);
        const on = single(t) && step?.status === "planned" ? step.plannedOn : undefined;
        task.dueOn = !on ? late(occurrenceDates(school, o).due) : letter === "a" || letter === "b" ? addPlainDays(on, -7) : letter === "d" ? addPlainDays(on, 5) : on;
      }
    }
    if (task.status !== "open") continue;
    const stays = task.ownerChosen && state.users.some((u) => u.id === task.ownerId && u.memberships.some((m) => m.schoolId === schoolId && m.status === "active"));
    const owner = defaultOwner(state, school, task.role, task.pillarNumber);
    if (stays || task.ownerId === owner) continue;
    note(!task.ownerId ? `Given to ${nameOf(owner)}` : !owner ? `${nameOf(task.ownerId)} no longer has this role. Needs an owner` : `Moved from ${nameOf(task.ownerId)} to ${nameOf(owner)}`);
    task.ownerId = owner;
    task.ownerChosen = false;
  }
}

/** Adds the tasks of something that just happened. Returns how many were new. */
export function addEventTasks(state: WorkspaceState, school: SchoolRecord, event: TaskEvent): number {
  const before = state.tasks.length;
  for (const t of TEMPLATES.filter((x) => x.event === event)) {
    const task = make(state, school, t, `event:${state.today}`, state.today, event === "incident" ? state.today : addPlainDays(state.today, 7));
    if (!state.tasks.some((x) => x.id === task.id)) state.tasks.push(task);
  }
  return state.tasks.length - before;
}
