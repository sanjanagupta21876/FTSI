/**
 * Demo Mode runs on a fixed calendar date so that due dates, overdue counts and quarters stay
 * consistent with the sample data whenever the demonstration is given.
 */
export const DEMO_TODAY = "2026-12-28";

/** Timestamp on the demo date, using the presenter's real time of day. */
export function demoNow(): string {
  return `${DEMO_TODAY}T${new Date().toISOString().slice(11)}`;
}
