import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MOU_REQUIRED, mouPhase, renderMou, undecidedParts } from "./mou";
import { MOU_DRAFT } from "./mou-wording";
import type { MouRecord } from "./types";

const mou = { number: "MOU-1A2B3C4D", startsOn: "2026-04-01", endsOn: "2027-03-31", pillars: [2, 1], commercialTerms: "As in the $1 quote.", ftsiName: "A Person", ftsiTitle: "Director", schoolName: "B Person", schoolTitle: "Principal" };
const school = { name: "Sample School", city: "Sampletown", state: "Sample State" };

describe("MOU wording", () => {
  it("is the same in the app and in the database", () => {
    const sql = readFileSync("supabase/migrations/202701020015_mou.sql", "utf8");
    expect(MOU_DRAFT.trim()).toBe(sql.split("$mou$")[1]?.trim());
  });
  it("has every detail the system fills in, and says what is still to be decided", () => {
    for (const key of MOU_REQUIRED) expect(MOU_DRAFT).toContain(`{{${key}}}`);
    expect(undecidedParts(MOU_DRAFT)).toHaveLength(3);
  });
  it("fills in one school's details", () => {
    const text = renderMou(MOU_DRAFT, mou, school);
    expect(text).not.toContain("{{");
    expect(text).toContain("Sample School, Sampletown, Sample State");
    expect(text).toContain("- Pillar 1: AI-Enabled School\n- Pillar 2: Cyber-Safe School");
    expect(text).toContain("As in the $1 quote.");
  });
  it("says when a signed MOU is ending", () => {
    const signed = { ...mou, status: "signed" } as MouRecord;
    expect(mouPhase(signed, "2026-12-01")).toBe("signed");
    expect(mouPhase(signed, "2027-02-10")).toBe("ending");
    expect(mouPhase(signed, "2027-04-01")).toBe("ended");
    expect(mouPhase(undefined, "2027-04-01")).toBe("no_mou");
  });
});
