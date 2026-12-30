import { describe, expect, it } from "vitest";
import { mapPgError } from "./errors";
import { settle } from "./outcome";

describe("mapPgError", () => {
  it("shows messages written for people", () => {
    expect(mapPgError({ code: "23514", message: "RULE_BLOCKED: One person can lead at most two pillars." }).message).toBe("One person can lead at most two pillars.");
    expect(mapPgError({ code: "22023", message: "VALIDATION: Choose a meeting day." })).toMatchObject({ code: "VALIDATION", message: "Choose a meeting day." });
    expect(mapPgError({ code: "23505", message: "CONFLICT: Grade 6A already exists." })).toMatchObject({ code: "CONFLICT", message: "Grade 6A already exists." });
  });
  it("never shows database wording", () => {
    for (const code of ["23514", "23505", "42501", "XX000"])
      expect(mapPgError({ code, message: 'violates constraint "class_sections_grade_check"' }).message).not.toContain("constraint");
  });
});

describe("settle", () => {
  it("reports a demo outcome at once", () => {
    let seen = "";
    settle({ ok: true, message: "Saved." }, (o) => { seen = o.message; });
    expect(seen).toBe("Saved.");
  });
  it("turns a lost connection into a message", async () => {
    const outcome = await new Promise<{ ok: boolean; message: string }>((done) => settle(Promise.reject(new Error("fetch failed")), done));
    expect(outcome.ok).toBe(false);
    expect(outcome.message).toContain("could not reach the server");
  });
});
