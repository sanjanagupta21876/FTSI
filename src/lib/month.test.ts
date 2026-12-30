import { expect, it } from "vitest";
import { monthDays, shiftMonth } from "./month";

it("lays a month out in full weeks from Monday", () => {
  const days = monthDays("2026-12"); // 1 December 2026 is a Tuesday
  expect(days.slice(0, 2)).toEqual([null, "2026-12-01"]);
  expect(days.length % 7).toBe(0);
  expect(days.filter(Boolean)).toHaveLength(31);
  expect(monthDays("2027-02").filter(Boolean)).toHaveLength(28);
});
it("crosses the year", () => {
  expect(shiftMonth("2026-12", 1)).toBe("2027-01");
  expect(shiftMonth("2026-01", -1)).toBe("2025-12");
});
