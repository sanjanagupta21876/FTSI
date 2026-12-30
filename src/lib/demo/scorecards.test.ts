import { describe, expect, it } from "vitest";
import { execute, type CommandInput, type CommandName } from "./engine";
import { createInitialDemoState } from "./seed";
import { calculatePillarProgress } from "@/features/scorecards/pillar-progress";
import { behindPillars, computeMetrics, currentProgress, currentQuarter, latestScorecard, liveSnapshot } from "@/lib/workspace/selectors";
import type { ActingAs, WorkspaceState } from "@/lib/workspace/types";

const H = "sch-horizon";
const as = {
  coordinator: { userId: "u-h-coord", role: "coordinator", schoolId: H },
  principal: { userId: "u-h-principal", role: "principal", schoolId: H },
  mentor: { userId: "u-mentor-1", role: "mentor", schoolId: null },
  director: { userId: "u-director", role: "programme", schoolId: null },
  admin: { userId: "u-admin", role: "admin", schoolId: null },
} satisfies Record<string, ActingAs>;

function demo(change?: (s: WorkspaceState) => void) {
  let state: WorkspaceState = createInitialDemoState();
  change?.(state);
  return {
    get state() { return state; },
    do<K extends CommandName>(session: ActingAs, name: K, input: CommandInput<K>) {
      const result = execute({ ...state, session }, name, input);
      if (result.outcome.ok) state = result.state;
      return result.outcome;
    },
  };
}
const empty = (s: WorkspaceState) => { s.activities = []; s.evidenceItems = []; s.indicators = []; s.labLogs = []; s.scorecards = []; };

describe("missing data", () => {
  it("is never 0%: a school with a plan and no records has no score", () => {
    const { state } = demo(empty);
    const now = currentProgress(state, H);
    expect(now.overall).toBeNull();
    expect(now.pillars.every((p) => p.band === "no_data")).toBe(true);
    expect(now.metrics.map((m) => m.displayValue)).toEqual(Array(7).fill("Not enough data"));
  });
  it("is told apart from a real 0", () => {
    const d = demo(empty);
    expect(d.do(as.coordinator, "confirmIndicators", { schoolId: H, quarter: "q3", certifiedTeachers: 0, testedPrototypes: 0 }).ok).toBe(true);
    expect(computeMetrics(d.state, H, "q3")[0]!.displayValue).toBe("0.0%");
    expect(computeMetrics(d.state, H, "q3")[4]!.displayValue).toBe("0");
  });
  it("does not count a report that is still in time against the school", () => {
    const d = demo((s) => { const one = s.activities.find((a) => a.schoolId === H && a.status === "report_due")!; empty(s); s.activities = [{ ...one, plannedOn: "2026-12-26", report: undefined }]; });
    expect(currentProgress(d.state, H).pillars.every((p) => p.score === null)).toBe(true);
  });
});

describe("how it is calculated", () => {
  it("lists exactly the records behind every number", () => {
    const { state } = demo();
    const { metrics, pillars } = liveSnapshot(state, H, "q3");
    for (const m of metrics) if (m.areaKey === "ai_in_teaching" || m.areaKey === "industry_engagement") expect(m.sources).toHaveLength(m.value ?? 0);
    const cyber = metrics.find((m) => m.areaKey === "cyber_safety_awareness")!;
    expect(cyber.sources!.filter((s) => s.counted)).toHaveLength(cyber.numerator);
    for (const p of pillars) expect(p.sources!.filter((s) => s.counted)).toHaveLength(p.acceptedActivities + p.acceptedEvidence);
  });
  it("counts AI lessons of the quarter only", () => {
    const { state } = demo();
    const lessons = (q: "q2" | "q3") => computeMetrics(state, H, q).find((m) => m.areaKey === "ai_in_teaching")!.value!;
    const accepted = (from: string, to: string) => state.activities.filter((a) => a.schoolId === H && a.type === "ai_lesson" && a.status === "accepted" && a.report!.conductedOn >= from && a.report!.conductedOn <= to).length;
    expect(lessons("q2")).toBe(accepted("2026-07-01", "2026-09-30"));
    expect(lessons("q3")).toBe(accepted("2026-10-01", "2026-12-28"));
  });
  it("shares the weight of a part without data", () => {
    const p = calculatePillarProgress({ pillarNumber: 1, acceptedActivities: 1, plannedActivities: 2, acceptedEvidence: 0, expectedEvidence: 0, targets: [] }, { delivery: 60, evidence: 20, targets: 20, confirmed: true });
    expect(p.score).toBe(50);
  });
});

describe("a frozen scorecard", () => {
  const answers = { q1: "Better checking", q2: "None fell behind", q3: "Pitch mentors", q4: "Plan pitch day" };
  it("keeps its figures, records and weights when the records or the weights change", () => {
    const d = demo();
    d.do(as.coordinator, "prepareScorecard", { schoolId: H, period: "q3" });
    const id = latestScorecard(d.state, H, "q3")!.id;
    expect(d.do(as.coordinator, "confirmIndicators", { schoolId: H, quarter: "q3", certifiedTeachers: 14, testedPrototypes: 9 }).message).toContain("signatories");
    d.do(as.principal, "signScorecard", { id, answers });
    d.do(as.mentor, "signScorecard", { id });
    expect(d.do(as.principal, "releaseScorecard", { id }).ok).toBe(false);
    expect(d.do(as.admin, "releaseScorecard", { id }).ok).toBe(false);
    expect(d.do(as.director, "releaseScorecard", { id }).ok).toBe(true);
    const before = structuredClone(d.state.scorecards.find((s) => s.id === id)!);
    d.state.activities.filter((a) => a.schoolId === H && a.status === "accepted").forEach((a) => { a.title = "Changed later"; a.report!.quizAverage = 1; });
    expect(d.do(as.admin, "saveWeights", { delivery: 100, evidence: 0, targets: 0 }).ok).toBe(true);
    expect(d.state.scorecards.find((s) => s.id === id)).toEqual(before);
    expect(before.snapshot!.weights).toEqual({ delivery: 40, evidence: 30, targets: 30, confirmed: false });
    d.do(as.director, "issueCorrection", { id, reason: "A quiz average was wrong." });
    d.do(as.coordinator, "prepareScorecard", { schoolId: H, period: "q3" });
    expect(latestScorecard(d.state, H, "q3")).toMatchObject({ version: 2, status: "ready", snapshot: { weights: { delivery: 100, confirmed: true } } });
    expect(d.state.scorecards.find((s) => s.id === id)).toEqual(before);
  });
});

describe("weights, starting figures and year end", () => {
  it("lets only the Administrator confirm weights that add up to 100", () => {
    const d = demo();
    expect(d.do(as.director, "saveWeights", { delivery: 40, evidence: 30, targets: 30 }).ok).toBe(false);
    expect(d.do(as.admin, "saveWeights", { delivery: 40, evidence: 30, targets: 20 }).message).toContain("100");
    expect(d.do(as.admin, "saveWeights", { delivery: 40, evidence: 30, targets: 30 }).ok).toBe(true);
    expect(d.state.weights.confirmed).toBe(true);
  });
  it("fixes the starting figures after the first release", () => {
    expect(demo().do(as.coordinator, "saveStartFigures", { schoolId: H, values: { lab_utilisation: 10 } }).message).toContain("fixed");
    const d = demo((s) => { s.scorecards = []; });
    expect(d.do(as.coordinator, "saveStartFigures", { schoolId: H, values: { lab_utilisation: 101 } }).ok).toBe(false);
    expect(d.do(as.coordinator, "saveStartFigures", { schoolId: H, values: { lab_utilisation: 10 } }).ok).toBe(true);
    expect(liveSnapshot(d.state, H, "q3").areas.lab_utilisation).toEqual({ start: 10, target: 80 });
  });
  it("keeps a finished session in Q4 until the next one starts", () => {
    const { state } = demo();
    const school = state.schools.find((s) => s.id === H)!;
    expect(currentQuarter({ ...state, today: "2027-04-03" }, school)).toBe("q4");
  });
  it("opens the next year only in the last week, and saves its goals before", () => {
    const d = demo();
    expect(d.do(as.principal, "startNextYear", { schoolId: H }).message).toContain("can start from");
    expect(d.do(as.coordinator, "saveNextGoals", { schoolId: H, goals: ["", " "] }).ok).toBe(false);
    expect(d.do(as.coordinator, "saveNextGoals", { schoolId: H, goals: ["Every class finishes both capsules"] }).ok).toBe(true);
  });
  it("still names the pillars that fall behind", () => {
    expect(behindPillars(createInitialDemoState(), "sch-northstar").length).toBeGreaterThan(0);
  });
});
