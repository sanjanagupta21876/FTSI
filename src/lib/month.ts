import { formatPlainDate } from "@/lib/dates";

/** Move a YYYY-MM month forwards or backwards. */
export function shiftMonth(month: string, by: number): string {
  const [year = 1970, m = 1] = month.split("-").map(Number);
  return formatPlainDate(new Date(Date.UTC(year, m - 1 + by, 1))).slice(0, 7);
}

/** The days of a YYYY-MM month in full weeks from Monday. Days outside the month are null. */
export function monthDays(month: string): Array<string | null> {
  const [year = 1970, m = 1] = month.split("-").map(Number);
  const lead = (new Date(Date.UTC(year, m - 1, 1)).getUTCDay() + 6) % 7;
  const count = new Date(Date.UTC(year, m, 0)).getUTCDate();
  const cells: Array<string | null> = [...Array<null>(lead).fill(null), ...Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`)];
  while (cells.length % 7) cells.push(null);
  return cells;
}
