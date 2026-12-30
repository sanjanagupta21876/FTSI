/**
 * Working-day & Asia/Kolkata date utilities.
 * Blueprint Section 3.1: Store times in UTC; show Asia/Kolkata; store activity dates as plain YYYY-MM-DD dates.
 * Blueprint Section 7.4: Default working week is Monday–Saturday (skipping Sunday and school holiday blocks).
 */

export const DISPLAY_TIMEZONE = "Asia/Kolkata";

export type HolidayBlock = {
  startsOn: string; // YYYY-MM-DD
  endsOn: string; // YYYY-MM-DD
};

/** Parse a YYYY-MM-DD plain date safely in UTC midnight so local TZ never shifts it. */
export function parsePlainDate(dateStr: string): Date {
  const parts = dateStr.split("-").map(Number);
  const year = parts[0] ?? 1970;
  const month = parts[1] ?? 1;
  const day = parts[2] ?? 1;
  return new Date(Date.UTC(year, month - 1, day));
}

export function formatPlainDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Today's date in India, as YYYY-MM-DD. The server clock runs in UTC. */
export function todayInIndia(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: DISPLAY_TIMEZONE }).format(now);
}

/** The date `days` after a plain date. */
export function addPlainDays(date: string, days: number): string {
  const d = parsePlainDate(date);
  d.setUTCDate(d.getUTCDate() + days);
  return formatPlainDate(d);
}

/** Monday of the week that holds a plain date. */
export function weekStart(date: string): string {
  return addPlainDays(date, -((parsePlainDate(date).getUTCDay() + 6) % 7));
}

export function isHoliday(dateStr: string, holidays: HolidayBlock[]): boolean {
  return holidays.some((h) => dateStr >= h.startsOn && dateStr <= h.endsOn);
}

/**
 * Add N working days (Mon–Sat excluding school holidays). Counting starts the day AFTER startDate.
 * Example (Section 7.4): Thu 2027-04-15 + 3 working days = Fri (1), Sat (2), Sun skipped, Mon 2027-04-19 (3).
 */
export function addWorkingDays(
  startDate: string,
  days: number,
  holidays: HolidayBlock[] = [],
  workingDays: number[] = [1, 2, 3, 4, 5, 6],
): string {
  if (days <= 0) return startDate;

  const cursor = parsePlainDate(startDate);
  let counted = 0;

  while (counted < days) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    const dow = cursor.getUTCDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat
    const iso = formatPlainDate(cursor);
    if (workingDays.includes(dow) && !isHoliday(iso, holidays)) {
      counted += 1;
    }
  }

  return formatPlainDate(cursor);
}

/** Compute working days late (> 0 means overdue). Returns 0 when on time or early. */
export function workingDaysLate(
  dueOn: string,
  submittedOrToday: string,
  holidays: HolidayBlock[] = [],
  workingDays: number[] = [1, 2, 3, 4, 5, 6],
): number {
  if (submittedOrToday <= dueOn) return 0;

  const cursor = parsePlainDate(dueOn);
  const target = submittedOrToday;
  let late = 0;

  while (formatPlainDate(cursor) < target) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    const dow = cursor.getUTCDay();
    const iso = formatPlainDate(cursor);
    if (workingDays.includes(dow) && !isHoliday(iso, holidays)) {
      late += 1;
    }
  }

  return late;
}

export function formatDisplayDate(dateStr: string | null | undefined): string {
  if (!dateStr) return "—";
  const d = dateStr.length === 10 ? parsePlainDate(dateStr) : new Date(dateStr);
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: dateStr.length === 10 ? "UTC" : DISPLAY_TIMEZONE,
  }).format(d);
}

export function formatDisplayDateTime(isoString: string | null | undefined): string {
  if (!isoString) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: DISPLAY_TIMEZONE,
  }).format(new Date(isoString));
}
