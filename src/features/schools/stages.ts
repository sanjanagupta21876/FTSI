import { IMPLEMENTATION_STAGES, type StageKey } from "@/lib/constants/pillars";

/** The first of the eight stages a school has not finished. */
export function currentStage(done: (key: StageKey) => boolean) {
  return IMPLEMENTATION_STAGES.find((s) => !done(s.key));
}

export function stageName(done: (key: StageKey) => boolean): string {
  return currentStage(done)?.name ?? "Year complete";
}
