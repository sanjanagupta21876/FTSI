import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PILLARS } from "@/lib/constants/pillars";
import { AUDIT_QUESTIONS, EVIDENCE_REQUIREMENTS, PILLAR_LEVELS, SCORECARD_QUESTIONS, makePlanTargets } from "./reference";

const sql = readFileSync("supabase/seed/002_toolkit_2026_2.sql", "utf8");
const quoted = (text: string) => text.replace(/'/g, "''");

describe("Toolkit reference data", () => {
  it("has the Toolkit's counts", () => {
    expect(PILLARS).toHaveLength(6);
    expect(AUDIT_QUESTIONS).toHaveLength(18);
    expect(PILLAR_LEVELS).toHaveLength(24);
    expect(makePlanTargets()).toHaveLength(18);
    expect(EVIDENCE_REQUIREMENTS).toHaveLength(28);
    expect(SCORECARD_QUESTIONS).toHaveLength(4);
    for (const pillar of [1, 2, 3, 4, 5, 6, null]) expect(EVIDENCE_REQUIREMENTS.filter((r) => r.pillarNumber === pillar)).toHaveLength(4);
  });
  it("uses the same wording in Demo Mode and the database seed", () => {
    const texts = [...AUDIT_QUESTIONS.map((q) => q.text), ...PILLAR_LEVELS.map((l) => l.description), ...makePlanTargets().map((t) => t.label), ...EVIDENCE_REQUIREMENTS.map((r) => r.label), ...SCORECARD_QUESTIONS.map((q) => q.text)];
    expect(texts.filter((t) => !sql.includes(quoted(t)))).toEqual([]);
  });
});
