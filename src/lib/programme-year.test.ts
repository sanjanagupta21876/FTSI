import { expect, it } from "vitest";
import { todayInIndia } from "./dates";
import { sessionLabel, sessionStartYear } from "./programme-year";

it("puts January to March in the session that began the year before", () => {
  expect(sessionStartYear("2027-03-31")).toBe(2026);
  expect(sessionStartYear("2027-04-01")).toBe(2027);
  expect(sessionLabel(2026)).toBe("2026–27");
});

it("uses the date in India, not the server's", () => {
  expect(todayInIndia(new Date("2026-12-30T19:00:00Z"))).toBe("2026-12-31");
});
