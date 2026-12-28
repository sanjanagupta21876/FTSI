import { describe, expect, it } from "vitest";
import { getAuditStage, getSuggestedPillarLevel } from "./pillars";

describe("readiness audit rules (BR-04 & Section 7.7)", () => {
  it("maps sum of six pillar levels to correct stage (BR-04)", () => {
    expect(getAuditStage(6)).toBe("Foundation");
    expect(getAuditStage(11)).toBe("Foundation");
    expect(getAuditStage(12)).toBe("Growing");
    expect(getAuditStage(17)).toBe("Growing");
    expect(getAuditStage(18)).toBe("Strong");
    expect(getAuditStage(24)).toBe("Strong");
  });

  it("calculates suggested pillar level from 3 answers (Section 7.7)", () => {
    expect(getSuggestedPillarLevel(["no", "no", "no"])).toBe(1);
    expect(getSuggestedPillarLevel(["partly", "no", "no"])).toBe(1);
    expect(getSuggestedPillarLevel(["yes", "no", "no"])).toBe(2);
    expect(getSuggestedPillarLevel(["partly", "partly", "partly"])).toBe(2);
    expect(getSuggestedPillarLevel(["yes", "yes", "no"])).toBe(3);
    expect(getSuggestedPillarLevel(["yes", "yes", "partly"])).toBe(3);
    expect(getSuggestedPillarLevel(["yes", "yes", "yes"])).toBe(4);
  });
});
