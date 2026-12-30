import { describe, expect, it } from "vitest";
import { surveyAverage, surveyTotal, SURVEY_SHEETS } from "@/lib/constants/surveys";
import { agreedLevels, schoolAudit } from "@/lib/workspace/selectors";
import type { ActingAs, WorkspaceState } from "@/lib/workspace/types";
import { execute, type CommandInput, type CommandName } from "./engine";
import { createInitialDemoState } from "./seed";

const H = "sch-horizon";
const coordinator: ActingAs = { userId: "u-h-coord", role: "coordinator", schoolId: H };
const mentor: ActingAs = { userId: "u-mentor-1", role: "mentor", schoolId: null };
const principal: ActingAs = { userId: "u-h-principal", role: "principal", schoolId: H };

function demo(today: string) {
  let state: WorkspaceState = { ...createInitialDemoState(), today };
  return {
    get state() { return state; },
    do<K extends CommandName>(session: ActingAs, name: K, input: CommandInput<K>) {
      const result = execute({ ...state, session }, name, input);
      if (result.outcome.ok) state = result.state;
      return result.outcome;
    },
  };
}

describe("survey totals", () => {
  it("turns total points into an average and back", () => {
    expect(surveyAverage(20, 140)).toBe(70);
    expect(surveyTotal(20, 70)).toBe(140);
    expect(SURVEY_SHEETS.flatMap((s) => s.parts).every((p) => p.statements.length === 5)).toBe(true);
  });
});

describe("the March review", () => {
  it("waits for March", () => {
    expect(demo("2027-02-28").do(coordinator, "startAudit", { schoolId: H, kind: "endline", visitOn: "2027-02-28" }).ok).toBe(false);
  });

  it("gives a second set of levels and leaves April as signed", () => {
    const d = demo("2027-03-05");
    const april = structuredClone(schoolAudit(d.state, H)!);
    expect(d.do(coordinator, "startAudit", { schoolId: H, kind: "endline", visitOn: "2027-03-05" }).ok).toBe(true);
    const answers = d.state.auditQuestions.map((q) => ({ questionId: q.id, answer: "yes" as const, note: "" }));
    expect(d.do(coordinator, "saveAuditAnswers", { schoolId: H, kind: "endline", answers }).ok).toBe(true);
    expect(d.do(coordinator, "saveAuditSummary", {
      schoolId: H, kind: "endline", gaps: ["More partner visits next year"], gapPillars: [5],
      surveys: (["teacher_ai", "student_ai", "student_cyber"] as const).map((survey) => ({ survey, respondents: 20, averageScore: 80 })),
    }).ok).toBe(true);
    d.do(mentor, "signAudit", { schoolId: H, kind: "endline" });
    expect(agreedLevels(d.state, H)?.map((s) => s.label)).toEqual(["April"]);
    d.do(principal, "signAudit", { schoolId: H, kind: "endline" });
    expect(agreedLevels(d.state, H)?.map((s) => s.label)).toEqual(["April", "March"]);
    expect(schoolAudit(d.state, H)).toEqual(april);
  });
});

describe("gaps", () => {
  it("become a plan suggestion once", () => {
    const d = demo("2026-12-28");
    const gap = { schoolId: H, pillarNumber: 4, text: "Structured mentoring and IPR checks", source: "audit" as const };
    expect(d.do(coordinator, "addSuggestion", gap).ok).toBe(true);
    expect(d.do(coordinator, "addSuggestion", gap).ok).toBe(false);
    expect(d.state.planSuggestions).toMatchObject([{ pillarNumber: 4, status: "open" }]);
  });
});
