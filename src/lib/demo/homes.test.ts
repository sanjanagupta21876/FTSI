import { describe, expect, it } from "vitest";
import { DEMO_TODAY } from "./clock";
import { nextToolkitStep, PILLAR_STEPS } from "@/lib/constants/pillar-steps";
import { canOpenAdminSection, canOpenSchoolPage, type AdminSection } from "@/lib/auth/permissions";
import { createInitialDemoState } from "./seed";
import { WEEK_TASK_LIMIT, activityGroup, agreedLevels, listPersonas, mentorNextAction, myUpcoming, officeTasks, pendingApprovals, schoolProblems, schoolTasks, schoolsNeedingAttention, waitingForOthers, weekTasks, type Task } from "@/lib/workspace/selectors";

const state = createInitialDemoState();
const people = listPersonas(state);
const inSchool = people.filter((p) => p.schoolId);
const task = (id: string, dueOn?: string, overdue = false): Task => ({ id, title: id, detail: "", href: "/", ...(dueOn ? { dueOn } : {}), overdue });

describe("tasks on the home pages", () => {
  it("puts overdue work first, then the earliest due date, for every school account", () => {
    for (const p of inSchool) {
      const tasks = schoolTasks(state, p, p.schoolId!);
      const sorted = [...tasks].sort((a, b) => Number(!!b.overdue) - Number(!!a.overdue) || (a.dueOn ?? "9999").localeCompare(b.dueOn ?? "9999"));
      expect(tasks.map((t) => t.id)).toEqual(sorted.map((t) => t.id));
    }
  });
  it("shows seven tasks at most and still says how many there are", () => {
    const many = Array.from({ length: 10 }, (_, i) => task(`t${i}`));
    expect(weekTasks(many).shown.map((t) => t.id)).toEqual(many.slice(0, 7).map((t) => t.id));
    expect(weekTasks(many)).toMatchObject({ total: 10 });
    expect(weekTasks(many).shown).toHaveLength(WEEK_TASK_LIMIT);
    expect(weekTasks([task("one")]).shown).toHaveLength(1);
  });
  it("links only to pages the account can open", () => {
    for (const p of inSchool) {
      const links = [...schoolTasks(state, p, p.schoolId!), ...schoolProblems(state, p.schoolId!), ...(p.role === "coordinator" ? waitingForOthers(state, p.schoolId!) : [])];
      const needed = p.role === "principal" || p.role === "coordinator" ? links : schoolTasks(state, p, p.schoolId!);
      for (const { href } of needed) {
        const [, area, id, page = ""] = href.split("#")[0]!.split("/");
        expect([area, id]).toEqual(["school", p.schoolId]);
        expect(canOpenSchoolPage(p.role, page)).toBe(true);
      }
    }
    for (const role of ["admin", "programme", "ops"] as const)
      for (const t of officeTasks(state, role)) expect(canOpenAdminSection([role], t.href.split("/")[2] as AdminSection)).toBe(true);
  });
  it("counts the same approvals as the principal's list", () => {
    const p = people.find((x) => x.userId === "u-h-principal")!;
    expect(pendingApprovals(state, "sch-horizon")).toBe(schoolTasks(state, p, "sch-horizon").filter((t) => /^(Decide|Review and sign)/.test(t.title)).length);
  });
});

describe("home page details", () => {
  it("lists only the teacher's own coming activities, soonest first", () => {
    for (const p of inSchool) {
      const rows = myUpcoming(state, p, p.schoolId!);
      expect(rows.length).toBeLessThanOrEqual(3);
      expect(rows.every((a) => a.teacherId === p.userId && a.plannedOn >= "2026-12-28")).toBe(true);
      expect(rows.map((a) => a.plannedOn)).toEqual(rows.map((a) => a.plannedOn).sort());
    }
  });
  it("limits problems to three and orders schools by need", () => {
    for (const s of state.schools) expect(schoolProblems(state, s.id).length).toBeLessThanOrEqual(3);
    const need = schoolsNeedingAttention(state).map((r) => r.need);
    expect(need).toEqual([...need].sort((a, b) => b - a));
    expect(mentorNextAction(state, "sch-northstar").reason).toContain("overdue");
  });
  it("shows April levels only after the audit is agreed", () => {
    expect(agreedLevels(state, "sch-horizon").map((s) => [s.label, s.levels.length])).toEqual([["April", 6]]);
    expect(agreedLevels(state, "sch-lakeside")).toEqual([]);
  });
  it("sorts activities into tabs for the person looking", () => {
    const by = (userId: string) => people.find((p) => p.userId === userId)!;
    const due = state.activities.find((a) => a.id === "act-h-19")!;
    const waiting = state.activities.find((a) => a.id === "act-h-20")!;
    expect(activityGroup(due, by("u-h-teacher"), DEMO_TODAY)).toBe("todo");
    expect(activityGroup(due, by("u-h-principal"), DEMO_TODAY)).toBe("other");
    expect(activityGroup(waiting, by("u-h-principal"), DEMO_TODAY)).toBe("todo");
    expect(activityGroup(waiting, by("u-h-teacher"), DEMO_TODAY)).toBe("upcoming");
    expect(activityGroup({ ...due, status: "accepted" }, by("u-h-teacher"), DEMO_TODAY)).toBe("done");
  });
  it("finds the Toolkit step for the month", () => {
    for (const n of [1, 2, 3, 4, 5, 6]) expect(PILLAR_STEPS[n]).toHaveLength(7);
    expect(nextToolkitStep(1, "2026-04-10")?.title).toBe("AI baseline");
    expect(nextToolkitStep(1, "2026-12-28")?.title).toBe("Student AI capsules");
    expect(nextToolkitStep(4, "2026-05-01")?.title).toBe("Idea intake");
    expect(nextToolkitStep(6, "2027-03-20")?.title).toBeDefined();
  });
});
