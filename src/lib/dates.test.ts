import { describe, expect, it } from "vitest";
import { addWorkingDays, workingDaysLate } from "./dates";

describe("working-day calculations (Blueprint Section 7.4)", () => {
  it("skips Sunday when counting Mon-Sat working days (Thursday 15 Apr 2027 example)", () => {
    // Thu 15 Apr + 3 working days = Fri (1), Sat (2), Sun skipped, Mon 19 Apr (3)
    expect(addWorkingDays("2027-04-15", 3)).toBe("2027-04-19");
  });

  it("skips a school holiday falling on Monday", () => {
    const holidays = [{ startsOn: "2027-04-19", endsOn: "2027-04-19" }];
    expect(addWorkingDays("2027-04-15", 3, holidays)).toBe("2027-04-20");
  });

  it("handles multi-day holiday blocks", () => {
    const holidays = [{ startsOn: "2027-04-16", endsOn: "2027-04-19" }];
    // Fri–Mon blocked; Tue (1), Wed (2), Thu (3)
    expect(addWorkingDays("2027-04-15", 3, holidays)).toBe("2027-04-22");
  });

  it("computes working days late accurately", () => {
    expect(workingDaysLate("2027-04-19", "2027-04-19")).toBe(0);
    expect(workingDaysLate("2027-04-19", "2027-04-20")).toBe(1);
    // Due Saturday 17 Apr, submitted Monday 19 Apr => Sunday skipped => 1 working day late
    expect(workingDaysLate("2027-04-17", "2027-04-19")).toBe(1);
  });
});
