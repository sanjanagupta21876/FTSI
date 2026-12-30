import { readFileSync } from "node:fs";

/** Support level per activity code, read from the FTSI list. Used by tests only. */
export const STEP_SUPPORT_CSV: Record<string, string> = Object.fromEntries(
  [...readFileSync("docs/ftsi/ftsi_tasks.csv", "utf8").matchAll(/^P\d\.\d[a-z]?,\d,(P\d\.\d),.*?,(Guide|Assist|Deliver),/gm)].map((m) => [m[1]!, m[2]!.toLowerCase()]),
);
