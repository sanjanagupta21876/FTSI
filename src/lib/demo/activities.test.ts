import { describe, expect, it } from "vitest";
import { STEP_SUPPORT_CSV } from "./step-support.fixture";
import { execute, type ActivityInput, type CommandInput, type CommandName, type ReportInput } from "./engine";
import { createInitialDemoState } from "./seed";
import { YEAR_STEPS, stepDefaults } from "@/lib/workspace/plan-steps";
import { activityNext, computeMetrics, currentProgress, lastImprovement } from "@/lib/workspace/selectors";
import type { ActingAs, WorkspaceState } from "@/lib/workspace/types";

const H = "sch-horizon";
const as = {
  principal: { userId: "u-h-principal", role: "principal", schoolId: H },
  teacher: { userId: "u-h-teacher", role: "teacher", schoolId: H },
  lead: { userId: "u-h-lead", role: "pillar_lead", schoolId: H },
  mentor: { userId: "u-mentor-1", role: "mentor", schoolId: null },
  otherMentor: { userId: "u-mentor-2", role: "mentor", schoolId: null },
} satisfies Record<string, ActingAs>;

function demo() {
  let state: WorkspaceState = createInitialDemoState();
  return {
    get state() { return state; },
    do<K extends CommandName>(session: ActingAs, name: K, input: CommandInput<K>) {
      const result = execute({ ...state, session }, name, input);
      if (result.outcome.ok) state = result.state;
      return result.outcome;
    },
  };
}
const plan: ActivityInput = {
  schoolId: H, type: "ai_lesson", title: "Source checking practice", objective: "Compare answers with two sources.", expectedOutcome: "Each group corrects two facts.",
  plannedOn: "2026-12-28", startTime: "10:00", venue: "Library", teacherId: "u-h-teacher", supportLevel: "guide", sectionsCovered: ["9A"], linkedPillars: [], submit: true,
  clashOverrideReason: "The class meets in the break",
  checks: [{ key: "room_devices", isDone: true }, { key: "consent", isDone: false, notNeededReason: "No media is recorded" }, { key: "safety_plan", isDone: true }],
};
const report = (id: string, more: Partial<ReportInput> = {}): ReportInput => ({
  id, conductedOn: "2026-12-28", girls: 5, boys: 5, teachers: 1, guests: 0, outcomeText: "The class finished the sheet.", whatStudentsLearnt: "Two sources are safer than one.", whatToChange: "Start sooner.", rating: 4, ...more,
});
/** An approved activity whose report is due. */
function due(more: Partial<ActivityInput> = {}) {
  const d = demo();
  expect(d.do(as.teacher, "saveActivity", { ...plan, ...more })).toMatchObject({ ok: true });
  const id = d.state.activities.at(-1)!.id;
  expect(d.do(as.principal, "decideActivity", { id, approve: true }).ok).toBe(true);
  return { d, id, get activity() { return d.state.activities.find((a) => a.id === id)!; } };
}

describe("activity from plan to accepted report", () => {
  it("names who acts next at every step", () => {
    const { d, id } = due();
    const next = () => activityNext(d.state, d.state.activities.find((a) => a.id === id)!)?.need ?? "";
    expect(next()).toMatch(/Send the report by/);
    d.do(as.teacher, "submitReport", report(id));
    expect(next()).toMatch(/Check the report/);
    d.do(as.mentor, "reviewReport", { id, accept: false, note: "Please check the numbers." });
    expect(next()).toMatch(/Correct the report/);
    d.do(as.teacher, "submitReport", report(id, { girls: 4 }));
    d.do(as.mentor, "reviewReport", { id, accept: true, note: "" });
    expect(next()).toMatch(/one change for next time/);
  });
  it("counts only an accepted report", () => {
    const { d, id } = due();
    const accepted = () => currentProgress(d.state, H).pillars[0]!.acceptedActivities;
    const before = accepted();
    const metrics = JSON.stringify(computeMetrics(d.state, H, "q3"));
    d.do(as.teacher, "submitReport", report(id));
    expect(accepted()).toBe(before);
    d.do(as.mentor, "reviewReport", { id, accept: false, note: "Please check the numbers." });
    expect(accepted()).toBe(before);
    d.do(as.teacher, "submitReport", report(id));
    d.do(as.mentor, "reviewReport", { id, accept: true, note: "" });
    expect(accepted()).toBe(before + 1);
    expect(JSON.stringify(computeMetrics(d.state, H, "q3"))).not.toBe(metrics);
  });
  it("takes the same report twice without a second record", () => {
    const { d, id } = due();
    expect(d.do(as.teacher, "submitReport", report(id)).ok).toBe(true);
    const first = d.state.activities.find((a) => a.id === id)!.report!.id;
    expect(d.do(as.teacher, "submitReport", report(id)).ok).toBe(true);
    expect(d.state.activities.find((a) => a.id === id)!.report!.id).toBe(first);
    expect(d.do(as.teacher, "submitReport", report(id, { outcomeText: "Another story altogether." })).ok).toBe(false);
  });
  it("accepts photo links only over https and with consent", () => {
    const { d, id } = due();
    expect(d.do(as.teacher, "submitReport", report(id, { photoLinks: ["http://drive.example.com/a"], photoConsent: true })).ok).toBe(false);
    expect(d.do(as.teacher, "submitReport", report(id, { photoLinks: ["https://drive.example.com/a"] })).ok).toBe(false);
    expect(d.do(as.teacher, "submitReport", report(id, { outcomeText: "Call 98765 43210 for details" })).ok).toBe(false);
    expect(d.do(as.teacher, "submitReport", report(id, { photoLinks: ["https://drive.example.com/a", ""], photoConsent: true })).ok).toBe(true);
  });
});

describe("one change for next time", () => {
  it("is written by one side, agreed by the other and shown the next time", () => {
    const { d, id } = due();
    expect(d.do(as.teacher, "proposeImprovement", { id, text: "Start with the quiz." }).ok).toBe(false);
    d.do(as.teacher, "submitReport", report(id));
    d.do(as.mentor, "reviewReport", { id, accept: true, note: "" });
    expect(d.do(as.otherMentor, "proposeImprovement", { id, text: "Start with the quiz." }).ok).toBe(false);
    expect(d.do(as.mentor, "proposeImprovement", { id, text: "Start with the quiz." }).ok).toBe(true);
    expect(d.do(as.mentor, "agreeImprovement", { id }).ok).toBe(false);
    expect(d.do(as.teacher, "agreeImprovement", { id }).ok).toBe(true);
    expect(d.do(as.teacher, "proposeImprovement", { id, text: "Something else instead" }).ok).toBe(false);
    expect(lastImprovement(d.state, H, "ai_lesson")?.text).toBe("Start with the quiz.");
  });
});

describe("starting from the year plan", () => {
  it("keeps the step and refuses a type of another pillar", () => {
    const d = demo();
    expect(d.do(as.teacher, "saveActivity", { ...plan, stepCode: "P2.4" }).ok).toBe(false);
    expect(d.do(as.teacher, "saveActivity", { ...plan, stepCode: "P1.6" }).ok).toBe(true);
    expect(d.state.activities.at(-1)).toMatchObject({ stepCode: "P1.6", stepOccurrence: 1, pillarNumber: 1 });
  });
  it("lets general pillar work go without classes, on a named pillar", () => {
    const d = demo();
    const work = { ...plan, type: "pillar_work" as const, sectionsCovered: [] };
    expect(d.do(as.teacher, "saveActivity", work).ok).toBe(false);
    expect(d.do(as.teacher, "saveActivity", { ...work, pillarNumber: 4 }).ok).toBe(true);
    expect(d.state.activities.at(-1)!.pillarNumber).toBe(4);
  });
  it("suggests a type of the step's own pillar and the support the FTSI list names", () => {
    for (const step of YEAR_STEPS) expect(stepDefaults(step).supportLevel, step.code).toBe(STEP_SUPPORT_CSV[step.code]);
  });
});
