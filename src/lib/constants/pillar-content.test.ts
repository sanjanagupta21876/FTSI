import { describe, expect, it } from "vitest";
import { AUDIT_QUESTIONS, EVIDENCE_REQUIREMENTS, makePlanTargets, PILLAR_LEVELS } from "@/lib/workspace/reference";
import { PILLAR_CONTENT, SUPPORT_LEVELS } from "./pillar-content";
import { monthsInWords, PILLAR_STEPS } from "./pillar-steps";
import { PILLARS } from "./pillars";

describe("public pillar pages", () => {
  it("gives every pillar its own address", () => {
    expect(new Set(PILLARS.map((p) => p.slug)).size).toBe(6);
    for (const p of PILLARS) expect(p.slug).toMatch(/^[a-z]+(-[a-z]+)*$/);
  });

  it.each(PILLARS.map((p) => [p.name, p.number] as const))("%s has every section filled in", (_, number) => {
    const c = PILLAR_CONTENT[number]!;
    expect(c.focus).toHaveLength(5);
    expect(c.support).toHaveLength(PILLAR_STEPS[number]!.length);
    for (const [level] of c.support) expect(SUPPORT_LEVELS.map((s) => s.level)).toContain(level);
    for (const list of [c.why, c.problems, c.faqs, c.recognition, ...Object.values(c.activities), ...Object.values(c.roles)]) expect(list.length).toBeGreaterThan(0);
    const mine = (rows: ReadonlyArray<{ pillarNumber: number | null }>) => rows.filter((r) => r.pillarNumber === number).length;
    expect([mine(makePlanTargets()), mine(PILLAR_LEVELS), mine(EVIDENCE_REQUIREMENTS), mine(AUDIT_QUESTIONS)]).toEqual([3, 4, 4, 3]);
  });

  it("writes months in words", () => {
    expect(monthsInWords([[0, 0]])).toBe("April");
    expect(monthsInWords([[1, 1], [8, 8]])).toBe("May and December");
    expect(monthsInWords([[3, 8]])).toBe("July to December");
  });
});
