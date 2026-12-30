/**
 * Pillar and programme progress index.
 *
 * The seven blueprint performance areas (calculations.ts) stay the official scorecard measures.
 * This index summarises them for each of the six pillars, using only accepted records:
 *
 *   delivery (40)  accepted activities ÷ activities planned to date
 *   evidence (30)  accepted checklist items ÷ items expected by the end of the quarter
 *   targets  (30)  mapped performance areas ÷ agreed target for the quarter
 *
 * A component with no data is left out and the remaining weights are rescaled, so missing data
 * never appears as 0%. The weights are a proposal until an administrator confirms them in Settings.
 */
import type { RecordSource } from "./calculations";

export type ProgressBand = "on_track" | "progressing" | "needs_support" | "no_data";

export type PillarProgressInput = {
  pillarNumber: number;
  acceptedActivities: number;
  plannedActivities: number;
  acceptedEvidence: number;
  expectedEvidence: number;
  /** False while the pillar has no record to judge. Its score is then "Not enough data". */
  hasRecords?: boolean;
  /** The records behind the score. */
  sources?: RecordSource[];
  targets: Array<{ label: string; value: number | null; target: number; unit: "%" | "count" | "points" }>;
};

export type PillarProgress = PillarProgressInput & {
  score: number | null;
  components: { delivery: number | null; evidence: number | null; targets: number | null };
  band: ProgressBand;
};

export type ProgressWeights = { delivery: number; evidence: number; targets: number; confirmed: boolean };

/** FTSI's proposal, used until an administrator confirms the weights in Settings. */
export const PROPOSED_WEIGHTS: ProgressWeights = { delivery: 40, evidence: 30, targets: 30, confirmed: false };

export function progressBand(score: number | null): ProgressBand {
  if (score === null) return "no_data";
  if (score >= 75) return "on_track";
  if (score >= 50) return "progressing";
  return "needs_support";
}

const percent = (part: number, whole: number) =>
  whole > 0 ? Math.min(100, (part / whole) * 100) : null;

export function calculatePillarProgress(input: PillarProgressInput, share: ProgressWeights = PROPOSED_WEIGHTS): PillarProgress {
  const targetValues = input.targets
    .filter((t) => t.value !== null && t.target > 0)
    .map((t) => percent(t.value ?? 0, t.target) ?? 0);
  const components = input.hasRecords === false ? { delivery: null, evidence: null, targets: null } : {
    delivery: percent(input.acceptedActivities, input.plannedActivities),
    evidence: percent(input.acceptedEvidence, input.expectedEvidence),
    targets: targetValues.length
      ? targetValues.reduce((a, b) => a + b, 0) / targetValues.length
      : null,
  };

  let weighted = 0;
  let weights = 0;
  for (const key of ["delivery", "evidence", "targets"] as const) {
    const value = components[key];
    if (value === null) continue;
    weighted += value * share[key];
    weights += share[key];
  }
  const score = weights > 0 ? weighted / weights : null;
  return { ...input, score, components, band: progressBand(score) };
}

/** Programme score is the plain average of the pillars that have data. */
export function calculateOverallProgress(pillars: PillarProgress[]): number | null {
  const scores = pillars.map((p) => p.score).filter((s): s is number => s !== null);
  return scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null;
}
