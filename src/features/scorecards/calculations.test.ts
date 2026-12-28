import { describe, expect, it } from "vitest";
import {
  calculateCountMetric,
  calculateRatioMetric,
  calculateWeightedQuizAverage,
  isPillarBehind,
} from "./calculations";

describe("scorecard calculations sample (Blueprint Section 12.3)", () => {
  it("12 certified of 30 teachers = 40.0%", () => {
    const res = calculateRatioMetric("teacher_competency", "Teacher competency", 12, 30);
    expect(res.displayValue).toBe("40.0%");
    expect(res.numerator).toBe(12);
    expect(res.denominator).toBe(30);
  });

  it("weighted quiz average: 60 from 40 students, 80 from 10 students = 64.0%", () => {
    const res = calculateWeightedQuizAverage([
      { quizAverage: 60, quizRespondents: 40 },
      { quizAverage: 80, quizRespondents: 10 },
    ]);
    expect(res.displayValue).toBe("64.0%");
    expect(res.numerator).toBe(3200);
    expect(res.denominator).toBe(50);
  });

  it("18 of 24 eligible sections completed all cyber capsules = 75.0%", () => {
    const res = calculateRatioMetric("cyber_safety_awareness", "Cyber-safety awareness", 18, 24);
    expect(res.displayValue).toBe("75.0%");
  });

  it("7 accepted AI lessons (2 returned ignored) = 7", () => {
    const res = calculateCountMetric("ai_in_teaching", "AI in teaching", 7);
    expect(res.displayValue).toBe("7");
  });

  it("34 of 40 timetabled lab periods used = 85.0%", () => {
    const res = calculateRatioMetric("lab_utilisation", "Lab utilisation", 34, 40);
    expect(res.displayValue).toBe("85.0%");
  });

  it("0 timetabled lab periods = Not enough data (never 0%)", () => {
    const res = calculateRatioMetric("lab_utilisation", "Lab utilisation", 0, 0);
    expect(res.value).toBeNull();
    expect(res.displayValue).toBe("Not enough data");
    expect(res.isComplete).toBe(false);
  });

  it("1 visit, 2 expert talks, 1 mentor session accepted = 4", () => {
    const res = calculateCountMetric("industry_engagement", "Industry engagement", 1 + 2 + 1);
    expect(res.displayValue).toBe("4");
  });

  it("flags pillar behind under Section 7.6 conditions", () => {
    expect(
      isPillarBehind({
        reportsOverFiveWorkingDaysLate: 2,
        actualScoreValue: 90,
        quarterTargetValue: 100,
      }).behind,
    ).toBe(true);

    expect(
      isPillarBehind({
        reportsOverFiveWorkingDaysLate: 0,
        actualScoreValue: 79,
        quarterTargetValue: 100,
      }).behind,
    ).toBe(true);

    expect(
      isPillarBehind({
        reportsOverFiveWorkingDaysLate: 1,
        actualScoreValue: 80,
        quarterTargetValue: 100,
      }).behind,
    ).toBe(false);
  });
});
