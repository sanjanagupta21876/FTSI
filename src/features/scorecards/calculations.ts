/**
 * Pure scorecard calculation engine implementing Blueprint Section 7.5, 7.6 & 12.3.
 * Kept pure and side-effect free so both Server Services and Vitest verify it deterministically.
 */

export type ScorecardAreaKey =
  | "teacher_competency"
  | "student_learning"
  | "cyber_safety_awareness"
  | "ai_in_teaching"
  | "innovation_projects"
  | "lab_utilisation"
  | "industry_engagement";

export type CalculatedMetric = {
  areaKey: ScorecardAreaKey;
  label: string;
  unit: "%" | "count" | "points";
  numerator: number;
  denominator: number | null;
  value: number | null;
  displayValue: string;
  isComplete: boolean;
  /** The exact records behind the number. Frozen together with it. */
  sources?: RecordSource[];
};

/** One record that a number was worked out from. `page` is its page inside the school. */
export type RecordSource = { label: string; detail: string; page?: string; counted: boolean };

/** Round only for display, to one decimal place (Blueprint Section 7.5). */
export function formatScoreValue(value: number | null, unit: "%" | "count" | "points"): string {
  if (value === null || !Number.isFinite(value)) return "Not enough data";
  if (unit === "count") return String(Math.round(value));
  return `${value.toFixed(1)}${unit === "%" ? "%" : ""}`;
}

export function calculateRatioMetric(
  areaKey: ScorecardAreaKey,
  label: string,
  numerator: number,
  denominator: number,
): CalculatedMetric {
  if (denominator <= 0) {
    return {
      areaKey,
      label,
      unit: "%",
      numerator,
      denominator,
      value: null,
      displayValue: "Not enough data",
      isComplete: false,
    };
  }
  const value = (numerator / denominator) * 100;
  return {
    areaKey,
    label,
    unit: "%",
    numerator,
    denominator,
    value,
    displayValue: formatScoreValue(value, "%"),
    isComplete: true,
  };
}

/**
 * Weighted quiz average: Sum of (quiz_average * respondents) / all respondents.
 * Never a simple average of class averages (Blueprint Section 7.5 & 12.3).
 */
export function calculateWeightedQuizAverage(
  reports: Array<{ quizAverage: number; quizRespondents: number }>,
): CalculatedMetric {
  const valid = reports.filter((r) => r.quizRespondents > 0);
  const totalRespondents = valid.reduce((sum, r) => sum + r.quizRespondents, 0);
  const weightedSum = valid.reduce((sum, r) => sum + r.quizAverage * r.quizRespondents, 0);

  if (totalRespondents <= 0) {
    return {
      areaKey: "student_learning",
      label: "Student learning",
      unit: "%",
      numerator: weightedSum,
      denominator: 0,
      value: null,
      displayValue: "Not enough data",
      isComplete: false,
    };
  }

  const value = weightedSum / totalRespondents;
  return {
    areaKey: "student_learning",
    label: "Student learning",
    unit: "%",
    numerator: weightedSum,
    denominator: totalRespondents,
    value,
    displayValue: formatScoreValue(value, "%"),
    isComplete: true,
  };
}

/** Pass null when nothing has been recorded yet. A count of 0 is a real answer. */
export function calculateCountMetric(
  areaKey: ScorecardAreaKey,
  label: string,
  acceptedCount: number | null,
): CalculatedMetric {
  return {
    areaKey,
    label,
    unit: "count",
    numerator: acceptedCount ?? 0,
    denominator: null,
    value: acceptedCount,
    displayValue: formatScoreValue(acceptedCount, "count"),
    isComplete: acceptedCount !== null,
  };
}

/**
 * Blueprint Section 7.6: Flag a pillar as behind when either condition is true:
 * 1. Two or more approved activities have reports more than 5 working days late.
 * 2. A mapped scorecard value is below 80% of the target planned for that quarter.
 */
export function isPillarBehind(input: {
  reportsOverFiveWorkingDaysLate: number;
  actualScoreValue: number | null;
  quarterTargetValue: number | null;
}): { behind: boolean; reasons: string[] } {
  const reasons: string[] = [];

  if (input.reportsOverFiveWorkingDaysLate >= 2) {
    reasons.push(
      `${input.reportsOverFiveWorkingDaysLate} approved activities have reports more than 5 working days late.`,
    );
  }

  if (
    input.actualScoreValue !== null &&
    input.quarterTargetValue !== null &&
    input.quarterTargetValue > 0 &&
    input.actualScoreValue < input.quarterTargetValue * 0.8
  ) {
    reasons.push("Scorecard value is below 80% of the planned quarter target.");
  }

  return { behind: reasons.length > 0, reasons };
}
