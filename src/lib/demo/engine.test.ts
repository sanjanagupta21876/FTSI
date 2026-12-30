import { describe, expect, it } from "vitest";
import { execute, type CommandInput, type CommandName, type ActivityInput } from "./engine";
import { createInitialDemoState } from "./seed";
import { canAccessSchool, computeMetrics, currentProgress, latestScorecard } from "@/lib/workspace/selectors";
import type { ActingAs, WorkspaceState } from "@/lib/workspace/types";

const H = "sch-horizon";
const as = {
  principal: { userId: "u-h-principal", role: "principal", schoolId: H },
  coordinator: { userId: "u-h-coord", role: "coordinator", schoolId: H },
  teacher: { userId: "u-h-teacher", role: "teacher", schoolId: H },
  mentor: { userId: "u-mentor-1", role: "mentor", schoolId: null },
  director: { userId: "u-director", role: "programme", schoolId: null },
  ops: { userId: "u-ops", role: "ops", schoolId: null },
  lakeside: { userId: "u-l-coord", role: "coordinator", schoolId: "sch-lakeside" },
  lakesidePrincipal: { userId: "u-l-principal", role: "principal", schoolId: "sch-lakeside" },
} satisfies Record<string, ActingAs>;

function demo() {
  let state: WorkspaceState = createInitialDemoState();
  return {
    get state() { return state; },
    do<K extends CommandName>(session: ActingAs, name: K, input: CommandInput<K>) {
      const result = execute({ ...state, session }, name, input);
      if (result.outcome.ok) state = result.state;
      return result.outcome;
    },
  };
}
const activity: ActivityInput = {
  schoolId: H, type: "ai_lesson", title: "Source checking practice", objective: "Compare answers with two sources.", expectedOutcome: "Each group corrects two facts.",
  plannedOn: "2027-01-12", startTime: "10:00", venue: "Library", teacherId: "u-h-teacher", supportLevel: "guide", sectionsCovered: ["9A"], linkedPillars: [], submit: true,
  checks: [{ key: "room_devices", isDone: true }, { key: "consent", isDone: false, notNeededReason: "No media is recorded" }, { key: "safety_plan", isDone: true }],
};

describe("school isolation and roles", () => {
  it("limits school staff and mentors to their own schools", () => {
    const { state } = demo();
    expect(canAccessSchool(state, as.principal, H)).toBe(true);
    expect(canAccessSchool(state, as.principal, "sch-northstar")).toBe(false);
    expect(canAccessSchool(state, as.mentor, "sch-saraswati")).toBe(false);
  });
  it("refuses writes to another school and by the wrong role", () => {
    const d = demo();
    expect(d.do(as.coordinator, "saveActivity", { ...activity, schoolId: "sch-northstar" }).ok).toBe(false);
    expect(d.do(as.principal, "saveActivity", activity).ok).toBe(false);
    expect(d.do(as.teacher, "decideActivity", { id: "act-h-20", approve: true }).ok).toBe(false);
    expect(d.do(as.teacher, "saveActivity", { ...activity, teacherId: "u-h-lead" }).ok).toBe(false);
  });
});

describe("activity workflow", () => {
  it("goes from draft to approval, and is returned with a reason", () => {
    const d = demo();
    expect(d.do(as.teacher, "saveActivity", activity).ok).toBe(true);
    const id = d.state.activities.at(-1)!.id;
    expect(d.do(as.principal, "decideActivity", { id, approve: false, reason: "short" }).ok).toBe(false);
    expect(d.do(as.principal, "decideActivity", { id, approve: false, reason: "Please choose a larger room." }).ok).toBe(true);
    expect(d.do(as.teacher, "saveActivity", { ...activity, id }).ok).toBe(true);
    expect(d.do(as.principal, "decideActivity", { id, approve: true }).ok).toBe(true);
    expect(d.state.activities.find((a) => a.id === id)?.status).toBe("approved");
  });
  it("needs a reason on blocked dates and a finished readiness check", () => {
    const d = demo();
    expect(d.do(as.teacher, "saveActivity", { ...activity, plannedOn: "2026-12-30" }).message).toContain("Winter break");
    expect(d.do(as.teacher, "saveActivity", { ...activity, checks: [] }).message).toContain("readiness check");
  });
  it("counts a report only after the mentor accepts it", () => {
    const d = demo();
    const cyber = () => computeMetrics(d.state, H, "q3").find((m) => m.areaKey === "cyber_safety_awareness")?.numerator;
    const report = { id: "act-h-19", conductedOn: "2026-12-22", girls: 30, boys: 35, teachers: 2, guests: 0, outcomeText: "Both sections completed it.", whatStudentsLearnt: "How to verify a request.", whatToChange: "Shorter quiz", rating: 4, quizAverage: 80, quizRespondents: 60 };
    expect(d.do(as.teacher, "submitReport", { ...report, girls: 999 }).ok).toBe(false);
    expect(d.do(as.teacher, "submitReport", report).ok).toBe(true);
    expect(cyber()).toBe(10);
    expect(d.do(as.mentor, "reviewReport", { id: "act-h-19", accept: true, note: "" }).ok).toBe(true);
    expect(cyber()).toBe(12);
  });
});

describe("audit, plan and evidence", () => {
  it("completes the Lakeside audit and opens planning", () => {
    const d = demo();
    const S = "sch-lakeside";
    const qs = d.state.auditQuestions.filter((q) => q.pillarNumber === 6);
    expect(d.do(as.lakeside, "startPlan", { schoolId: S }).ok).toBe(false);
    expect(d.do(as.lakeside, "saveAuditAnswers", { schoolId: S, answers: qs.map((q) => ({ questionId: q.id, answer: "partly" as const, note: "" })) }).ok).toBe(false);
    expect(d.do(as.lakeside, "saveAuditAnswers", { schoolId: S, answers: qs.map((q) => ({ questionId: q.id, answer: "partly" as const, note: "Some grades only" })) }).ok).toBe(true);
    expect(d.do(as.mentor, "signAudit", { schoolId: S }).ok).toBe(true);
    expect(d.do(as.lakesidePrincipal, "signAudit", { schoolId: S }).ok).toBe(true);
    expect(d.state.audits.find((a) => a.schoolId === S)?.status).toBe("locked");
    expect(d.do(as.lakeside, "startPlan", { schoolId: S }).ok).toBe(true);
  });
  it("refuses unsafe links, media without consent and contact details", () => {
    const d = demo();
    const item = { schoolId: H, requirementId: "er-4", evidenceOn: "2026-12-20", storage: "link" as const, url: "https://drive.horizon.example/x", hasStudentMedia: true, consentConfirmed: false };
    expect(d.do(as.coordinator, "saveEvidence", item).message).toContain("consent");
    expect(d.do(as.coordinator, "saveEvidence", { ...item, consentConfirmed: true, url: "http://x.example/y" }).ok).toBe(false);
    expect(d.do(as.coordinator, "saveEvidence", { ...item, consentConfirmed: true }).ok).toBe(true);
    expect(d.do(as.teacher, "saveActivity", { ...activity, objective: "Email parent@school.example for details" }).message).toContain("email");
  });
});

describe("scorecards", () => {
  it("never changes a released scorecard", () => {
    const d = demo();
    const before = structuredClone(latestScorecard(d.state, H, "q2")!);
    d.do(as.mentor, "reviewReport", { id: "act-h-18", accept: true, note: "" });
    expect(latestScorecard(d.state, H, "q2")).toEqual(before);
    expect(d.do(as.director, "issueCorrection", { id: before.id, reason: "Attendance total was wrong." }).ok).toBe(true);
    expect(d.state.scorecards.find((s) => s.id === before.id)).toEqual(before);
    expect(latestScorecard(d.state, H, "q2")?.version).toBe(2);
  });
  it("runs from preparation to release, with both signatures", () => {
    const d = demo();
    expect(d.do(as.coordinator, "prepareScorecard", { schoolId: H, period: "q3" }).ok).toBe(true);
    const id = latestScorecard(d.state, H, "q3")!.id;
    expect(d.do(as.principal, "signScorecard", { id, answers: {} }).ok).toBe(false);
    expect(d.do(as.principal, "signScorecard", { id, answers: { q1: "Better checking", q2: "None fell behind", q3: "Pitch mentors", q4: "Plan pitch day" } }).ok).toBe(true);
    expect(d.do(as.director, "releaseScorecard", { id }).ok).toBe(false);
    expect(d.do(as.mentor, "signScorecard", { id }).ok).toBe(true);
    expect(d.do(as.director, "releaseScorecard", { id }).ok).toBe(true);
    expect(latestScorecard(d.state, H, "q3")?.status).toBe("released");
  });
  it("needs both signatures before release", () => {
    const d = demo();
    const id = latestScorecard(d.state, "sch-northstar", "q2")!.id;
    expect(d.do(as.director, "releaseScorecard", { id }).ok).toBe(false);
  });
  it("keeps the sample schools strong, moderate and needing support", () => {
    const { state } = demo();
    const overall = (id: string) => currentProgress(state, id).overall ?? 0;
    expect(overall(H)).toBeGreaterThan(75);
    expect(overall("sch-saraswati")).toBeGreaterThan(50);
    expect(overall("sch-saraswati")).toBeLessThan(75);
    expect(overall("sch-northstar")).toBeLessThan(50);
  });
});

it("blocks activation until setup is complete", () => {
  expect(demo().do(as.ops, "activateSchool", { schoolId: "sch-deccan" }).ok).toBe(false);
});

describe("team and classes", () => {
  const club = { schoolId: H, name: "Robotics Club", championId: "u-h-teacher", meetingDay: "Friday" };

  it("adds a club, then edits the same one", () => {
    const d = demo();
    const clubs = () => d.state.schools.find((s) => s.id === H)!.clubChapters;
    const before = clubs().length;
    expect(d.do(as.coordinator, "saveClub", { ...club, id: null }).ok).toBe(true);
    const id = clubs().find((c) => c.name === club.name)!.id;
    expect(d.do(as.coordinator, "saveClub", { ...club, id, meetingDay: "Monday" }).message).toBe("Club saved.");
    expect(clubs()).toHaveLength(before + 1);
    expect(clubs().find((c) => c.id === id)?.meetingDay).toBe("Monday");
  });

  it("is read-only while the school is paused, for every role", () => {
    const d = demo();
    d.do(as.ops, "setSchoolStatus", { schoolId: H, status: "paused", reason: "Building repairs" });
    expect(d.do(as.coordinator, "addClassSection", { schoolId: H, grade: 5, section: "Z", girls: 1, boys: 1 }).message).toContain("paused");
    expect(d.do(as.coordinator, "saveClub", { ...club, id: null }).ok).toBe(false);
    expect(d.do(as.coordinator, "setPillarLead", { schoolId: H, pillarNumber: 1, userId: null }).ok).toBe(false);
    expect(d.do(as.ops, "addClassSection", { schoolId: H, grade: 5, section: "Z", girls: 1, boys: 1 }).ok).toBe(false);
  });
});
