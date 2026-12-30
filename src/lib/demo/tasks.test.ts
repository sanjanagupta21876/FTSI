import { describe, expect, it } from "vitest";
import { YEAR_STEPS, dateWarnings, suggestedDate } from "@/lib/workspace/plan-steps";
import { approvedPlan, listPersonas, schoolTasks, weekTasks } from "@/lib/workspace/selectors";
import { taskLists, taskView } from "@/lib/workspace/tasks";
import type { ActingAs, WorkspaceState } from "@/lib/workspace/types";
import { execute, type CommandInput, type CommandName } from "./engine";
import { createInitialDemoState } from "./seed";
import { refreshTasks } from "./tasks";

const H = "sch-horizon";
const coordinator: ActingAs = { userId: "u-h-coord", role: "coordinator", schoolId: H };
const principal: ActingAs = { userId: "u-h-principal", role: "principal", schoolId: H };

function demo() {
  let state: WorkspaceState = createInitialDemoState();
  return {
    get state() { return state; },
    task: (taskId: string, occurrence = "1") => state.tasks.find((t) => t.schoolId === H && t.taskId === taskId && t.occurrence === occurrence)!,
    do<K extends CommandName>(session: ActingAs, name: K, input: CommandInput<K>) {
      const result = execute({ ...state, session }, name, input);
      if (result.outcome.ok) state = result.state;
      return result.outcome;
    },
  };
}
const approve = (d: ReturnType<typeof demo>) => {
  d.do(coordinator, "savePlan", { schoolId: H, goals: ["Every class completes both capsules"], targets: {}, startsLater: {}, submit: true });
  return d.do(principal, "decidePlan", { id: d.state.annualPlans.find((p) => p.schoolId === H && p.status === "submitted")!.id, approve: true });
};

describe("the FTSI year", () => {
  it("has the 42 pillar steps, some more than once", () => {
    expect(new Set(YEAR_STEPS.map((s) => s.code)).size).toBe(42);
    expect(YEAR_STEPS.filter((s) => s.code === "P5.2").map((s) => s.occurrence)).toEqual([1, 2]);
  });

  it("suggests free working days that are still ahead", () => {
    const { state } = demo();
    const school = state.schools.find((s) => s.id === H)!;
    for (const step of YEAR_STEPS) {
      const on = suggestedDate(state, school, step);
      if (!on) continue;
      expect(on > state.today).toBe(true);
      expect(dateWarnings(state, school, on, [])).toEqual([]);
    }
  });

  it("asks to keep Class 10 light from December", () => {
    const { state } = demo();
    const school = state.schools.find((s) => s.id === H)!;
    const ten = school.classSections.filter((c) => c.grade === 10).map((c) => c.id);
    expect(dateWarnings(state, school, "2026-11-20", ten)).toEqual([]);
    expect(dateWarnings(state, school, "2027-02-10", ten).join()).toMatch(/Class 10 light/);
  });
});

describe("school tasks", () => {
  it("are made once", () => {
    const state = createInitialDemoState();
    refreshTasks(state, H, "");
    const keys = state.tasks.map((t) => t.id);
    refreshTasks(state, H, "");
    expect(state.tasks.map((t) => t.id)).toEqual(keys);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("have an owner or say that they need one", () => {
    const { state } = demo();
    for (const t of state.tasks) expect(taskView(state, t).ownerName).not.toBe("");
    expect(state.tasks.some((t) => t.schoolId === "sch-northstar" && taskView(state, t).needsOwner)).toBe(true);
  });

  it("never fill a home page with more than seven, or name one twice", () => {
    const { state } = demo();
    for (const p of listPersonas(state).filter((x) => x.schoolId)) {
      const all = schoolTasks(state, p, p.schoolId!);
      expect(weekTasks(all).shown.length).toBeLessThanOrEqual(7);
      expect(new Set(all.map((t) => t.id)).size).toBe(all.length);
    }
  });

  it("follow a new pillar lead and keep the history", () => {
    const d = demo();
    const open = d.state.tasks.find((t) => t.schoolId === H && t.pillarNumber === 6 && t.role === "pillar_lead" && t.status === "open")!;
    expect(d.do(coordinator, "setPillarLead", { schoolId: H, pillarNumber: 6, userId: "u-h-teacher" }).ok).toBe(true);
    const moved = d.state.tasks.find((t) => t.id === open.id)!;
    expect(moved.ownerId).toBe("u-h-teacher");
    expect(moved.history.at(-1)?.text).toMatch(/^Moved from .+ to .+/);
  });

  it("follow the approved plan: new dates, and closed when a step is left out", () => {
    const d = demo();
    const before = d.task("P4.6c").dueOn;
    d.do(coordinator, "savePlanSteps", { schoolId: H, steps: [{ code: "P4.6", occurrence: 1, status: "planned", plannedOn: "2027-02-24" }, { code: "P6.7", occurrence: 1, status: "not_this_year", reason: "Joined with the annual day" }] });
    expect(approvedPlan(d.state, H)?.version).toBe(1);
    expect(d.task("P4.6c").dueOn).toBe(before);
    expect(approve(d).ok).toBe(true);
    expect(approvedPlan(d.state, H)?.version).toBe(2);
    expect([d.task("P4.6a").dueOn, d.task("P4.6c").dueOn, d.task("P4.6d").dueOn]).toEqual(["2027-02-17", "2027-02-24", "2027-03-01"]);
    expect(d.task("P6.7a")).toMatchObject({ status: "not_needed", reason: "Not this year: Joined with the annual day" });
    d.do(coordinator, "savePlanSteps", { schoolId: H, steps: [{ code: "P6.7", occurrence: 1, status: "open" }] });
    approve(d);
    expect(d.task("P6.7a").status).toBe("open");
  });

  it("finish from the school's own records, without a second tick", () => {
    const { state } = demo();
    const audit = state.tasks.find((t) => t.schoolId === "sch-lakeside" && t.taskId === "C9")!;
    expect(taskView(state, audit)).toMatchObject({ done: false, page: "audit" });
    const signed = structuredClone(state);
    signed.audits.find((a) => a.schoolId === "sch-lakeside")!.signedByPrincipalAt = "2026-12-28T10:00:00Z";
    expect(taskView(signed, audit)).toMatchObject({ done: true, byRecord: true });
  });

  it("can be closed by the owner or the coordinator only", () => {
    const d = demo();
    const mentorTask = d.state.tasks.find((t) => t.schoolId === H && t.role === "mentor" && t.status === "open")!;
    expect(d.do(coordinator, "finishTask", { id: mentorTask.id }).ok).toBe(false);
    const own = taskLists(d.state, coordinator, H).later[0]!;
    expect(d.do(coordinator, "skipTask", { id: own.id, reason: "Already done last year" }).ok).toBe(true);
    expect(taskLists(d.state, coordinator, H).done.some((t) => t.id === own.id)).toBe(true);
    expect(d.do(coordinator, "addEventTasks", { schoolId: H, event: "incident" }).message).toBe("3 tasks added.");
  });
});
