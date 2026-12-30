/** FTSI programme year helpers. The partnership year runs from April to March. */
export type Quarter = "q1" | "q2" | "q3" | "q4";

export const QUARTERS: readonly Quarter[] = ["q1", "q2", "q3", "q4"];

export const QUARTER_LABELS: Record<Quarter, string> = {
  q1: "Q1 (Apr–Jun)",
  q2: "Q2 (Jul–Sep)",
  q3: "Q3 (Oct–Dec)",
  q4: "Q4 (Jan–Mar)",
};

export function isQuarter(value: string): value is Quarter {
  return (QUARTERS as readonly string[]).includes(value);
}

/** Quarter containing a YYYY-MM-DD date. */
export function quarterOf(date: string): Quarter {
  const month = Number(date.slice(5, 7));
  if (month >= 4 && month <= 6) return "q1";
  if (month >= 7 && month <= 9) return "q2";
  if (month >= 10) return "q3";
  return "q4";
}

/** Last day of a quarter for a session that starts on `sessionStartsOn` (1 April). */
export function quarterEnd(quarter: Quarter, sessionStartsOn: string): string {
  const year = Number(sessionStartsOn.slice(0, 4));
  switch (quarter) {
    case "q1":
      return `${year}-06-30`;
    case "q2":
      return `${year}-09-30`;
    case "q3":
      return `${year}-12-31`;
    case "q4":
      return `${year + 1}-03-31`;
  }
}

/** Share of the annual target expected by the end of the quarter. */
export function yearShare(quarter: Quarter): number {
  return (QUARTERS.indexOf(quarter) + 1) / 4;
}

/** Calendar year in which the April to March session containing `date` starts. */
export function sessionStartYear(date: string): number {
  return Number(date.slice(0, 4)) - (Number(date.slice(5, 7)) < 4 ? 1 : 0);
}

/** For example 2026 gives "2026–27". */
export function sessionLabel(startYear: number): string {
  return `${startYear}–${String(startYear + 1).slice(2)}`;
}
