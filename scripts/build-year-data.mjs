/**
 * Turns docs/ftsi/ftsi_tasks.csv and the 42 pillar steps into the data the software uses:
 *   supabase/seed/003_year_2026_2.sql   activity_templates and task_templates
 *   src/lib/demo/seed/task-templates.json   the same tasks for Demo Mode
 *
 * Run it after changing either source: node scripts/build-year-data.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";
import { PILLAR_STEPS } from "../src/lib/constants/pillar-steps.ts";

const VERSION = "2026.2";
const root = new URL("..", import.meta.url);

function readCsv(text) {
  const rows = [];
  let row = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell.replace(/\r$/, "")); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell || row.length) rows.push([...row, cell]);
  const [head, ...body] = rows;
  return body.filter((r) => r.length === head.length).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

/** Months count from April (0) to March (11), as in PILLAR_STEPS. */
const month = (n) => (Number(n) + 8) % 12;
const two = (n) => String(n).padStart(2, "0");

/** What has to happen before an "on event" task exists. The office's own events are not a school's tasks. */
const EVENTS = {
  C13: "team_change", C17: "purchase", C22: "behind", C38: "incident", C39: "incident", C40: "incident", C41: "trip", C42: "expert",
  C43: "ipr_minor", C44: "paid_filing", C46: "office", C47: "office", C48: "office", C49: "office", C51: "office",
};
/** Tasks counted in days from the day a school starts. */
const DAYS = { "Before the audit": 3, "Days 1-7 after approval": 7, "Days 8-14 after approval": 14, "Days 15-21 after approval": 21, "Days 22-30 after approval": 30, "By day 30 after approval": 30 };

function schedule(t) {
  const windows = t.activity_code ? PILLAR_STEPS[Number(t.pillar)][Number(t.activity_code.split(".")[1]) - 1].windows : [];
  const letter = t.activity_code ? t.task_id.slice(-1) : "";
  if (t.repeats === "per_activity") return { event: "activity", occurrences: [] };
  if (t.software_role === "student") return { event: "project", occurrences: [] };
  if (t.activity_code === "P5.7") return { event: "after_visit", occurrences: [] };
  if (EVENTS[t.task_id]) return { event: EVENTS[t.task_id], occurrences: [] };
  // Arranging comes first: tasks a and b are due by the 15th of the first month, c and d when the step ends.
  const early = letter === "a" || letter === "b";
  const once = ([from, to], i) => (early ? { k: String(i + 1), m0: from, m1: from, d: 15 } : { k: String(i + 1), m0: from, m1: to });
  if (windows.length > 1) return { occurrences: windows.map(once) };
  const from = month(t.start_month), to = month(t.end_month);
  const months = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  if (t.repeats === "monthly") return { occurrences: months.map((m) => ({ k: `m${two(m)}`, m0: m, m1: m, ...(early ? { d: 15 } : {}) })) };
  if (t.repeats === "quarterly") return { occurrences: [2, 5, 8, 11].map((m, i) => ({ k: `q${i + 1}`, m0: m, m1: m })) };
  if (t.repeats === "weekly") return { occurrences: Array.from({ length: 52 }, (_, i) => ({ k: `w${two(i + 1)}`, d0: i * 7, d1: i * 7 + 6 })) };
  // Every fortnight applies to holding and checking the meetings. Naming the champion and sharing the calendar happen once.
  if (t.repeats === "fortnightly" && !early) return { occurrences: months.flatMap((m) => [{ k: `m${two(m)}a`, m0: m, m1: m, d: 15 }, { k: `m${two(m)}b`, m0: m, m1: m }]) };
  return { occurrences: [once([from, to], 0)], ...(DAYS[t.timing_rule] ? { days: DAYS[t.timing_rule] } : {}) };
}

const tasks = readCsv(readFileSync(new URL("docs/ftsi/ftsi_tasks.csv", root), "utf8")).map((t) => ({ ...t, ...schedule(t) }));
if (tasks.length !== 237) throw new Error(`Expected 237 tasks, found ${tasks.length}.`);

const q = (v) => (v === undefined || v === "" ? "null" : `'${String(v).replaceAll("'", "''")}'`);
const j = (v) => `'${JSON.stringify(v)}'::jsonb`;
const level = Object.fromEntries(tasks.filter((t) => t.activity_code).map((t) => [t.activity_code, t.ftsi_level.toLowerCase()]));
const steps = Object.entries(PILLAR_STEPS).flatMap(([pillar, list]) => list.map((s, i) => ({ pillar, code: `P${pillar}.${i + 1}`, ...s })));
if (steps.length !== 42) throw new Error(`Expected 42 steps, found ${steps.length}.`);

const COLUMNS = ["task_id", "activity_code", "activity", "stage", "action", "responsible_person", "software_role", "supported_by", "accountable", "when_original", "start_month", "end_month", "repeats", "timing_rule", "priority", "depends_on_advisory", "ftsi_level", "class_group", "output", "done_when", "source", "basis"];
const NUMBERS = new Set(["start_month", "end_month"]);

writeFileSync(new URL("supabase/seed/003_year_2026_2.sql", root), `-- =============================================================================
-- The FTSI year, version ${VERSION}: 42 pillar steps and the 237 tasks of docs/ftsi/ftsi_tasks.csv
-- Written by scripts/build-year-data.mjs. Do not edit by hand. Run after 002. Safe to run again.
-- =============================================================================

begin;

insert into public.activity_templates (pillar_id, version, code, title, type, suggested_month, support_level, description, windows)
select p.id, '${VERSION}', s.code, s.title, 'pillar_step', s.suggested_month, s.support_level, s.output, s.windows
from (values
${steps.map((s) => `  (${s.pillar}, ${q(s.code)}, ${q(s.title)}, ${((s.windows[0][0] + 3) % 12) + 1}, ${q(level[s.code])}, ${q(s.output)}, ${j(s.windows)})`).join(",\n")}
) as s(pillar, code, title, suggested_month, support_level, output, windows)
join public.pillars p on p.number = s.pillar
on conflict (version, code) do nothing;

insert into public.task_templates (version, pillar_id, ${COLUMNS.join(", ")}, event, days_after_start, occurrences)
select '${VERSION}', p.id, ${COLUMNS.map((c) => `t.${c}`).join(", ")}, t.event, t.days_after_start, t.occurrences
from (values
${tasks.map((t, i) => `  (${t.pillar}, ${COLUMNS.map((c) => (NUMBERS.has(c) ? t[c] || (i ? "null" : "null::int") : q(t[c]) + (i ? "" : "::text"))).join(", ")}, ${q(t.event)}${i ? "" : "::text"}, ${t.days ?? (i ? "null" : "null::int")}, ${j(t.occurrences)})`).join(",\n")}
) as t(pillar, ${COLUMNS.join(", ")}, event, days_after_start, occurrences)
left join public.pillars p on p.number = t.pillar
on conflict (version, task_id) do nothing;

commit;
`);

writeFileSync(new URL("src/lib/demo/seed/task-templates.json", root), `[\n${tasks.map((t) => JSON.stringify({
  taskId: t.task_id, pillarNumber: Number(t.pillar), code: t.activity_code || undefined, title: t.action, output: t.output, role: t.software_role, repeats: t.repeats, priority: t.priority,
  dependsOn: t.depends_on_advisory || undefined, classGroup: t.class_group, event: t.event, days: t.days, occurrences: t.occurrences,
})).join(",\n")}\n]\n`);
console.log(`${steps.length} steps and ${tasks.length} tasks written.`);
