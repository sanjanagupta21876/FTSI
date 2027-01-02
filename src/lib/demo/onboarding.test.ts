import { describe, expect, it } from "vitest";
import { canOpenSchoolPage } from "@/lib/auth/permissions";
import { DEMO_TODAY } from "@/lib/demo/clock";
import { execute } from "@/lib/demo/engine";
import { createInitialDemoState } from "@/lib/demo/seed";
import { INDUCTION, fromIndia, indiaParts, joiningSteps, schoolSessions, sessionPeople } from "@/lib/workspace/induction";
import { currentMous } from "@/lib/workspace/mou";
import { MOU_DRAFT } from "@/lib/workspace/mou-wording";
import { officeTasks, schoolTasks } from "@/lib/workspace/selectors";
import type { ActingAs, WorkspaceState } from "@/lib/workspace/types";

const admin: ActingAs = { userId: "u-admin", role: "admin", schoolId: null };
const ops: ActingAs = { userId: "u-ops", role: "ops", schoolId: null };
const programme: ActingAs = { userId: "u-director", role: "programme", schoolId: null };
const mentor: ActingAs = { userId: "u-mentor-1", role: "mentor", schoolId: null };
const principal: ActingAs = { userId: "u-d-principal", role: "principal", schoolId: "sch-deccan" };
const other: ActingAs = { userId: "u-h-principal", role: "principal", schoolId: "sch-horizon" };
const coordinator: ActingAs = { userId: "u-h-coord", role: "coordinator", schoolId: "sch-horizon" };

/** Runs commands one after another and stops at the first refusal. */
function play(state: WorkspaceState, ...steps: Array<[ActingAs, Parameters<typeof execute>[1], object]>) {
  let message = "";
  for (const [session, name, input] of steps) {
    const { state: next, outcome } = execute({ ...state, session }, name, input as never);
    message = outcome.message;
    if (!outcome.ok) return { state, ok: false, message };
    state = next;
  }
  return { state, ok: true, message };
}
const deccan = (s: WorkspaceState) => currentMous(s, "sch-deccan");
const form = (over: object = {}) => ({ schoolId: "sch-deccan", startsOn: "2027-01-04", endsOn: "2028-01-03", pillars: [1, 2], commercialTerms: "As agreed in the quotation.", ftsiName: "Rajeshwari Nair", ftsiTitle: "Programme Director", schoolName: "Harish Reddy", schoolTitle: "Principal", ...over });

describe("MOU", () => {
  it("goes from the Principal's request to a signed MOU, and completes the setup item", () => {
    const start = createInitialDemoState();
    const id = deccan(start).open!.id;
    expect(schoolTasks(start, principal, "sch-deccan")[0]?.title).toMatch(/Read the MOU/);
    const asked = play(start, [principal, "decideMou", { id, agree: false, note: "Start one week later." }]);
    expect(deccan(asked.state).open).toMatchObject({ status: "changes", changeRequest: "Start one week later." });
    expect(officeTasks(asked.state, "ops").some((t) => t.title.startsWith("Change the MOU"))).toBe(true);
    const signed = play(asked.state,
      [ops, "saveMou", form({ startsOn: "2027-01-11" })], [ops, "sendMou", { id }], [principal, "decideMou", { id, agree: true }],
      [principal, "fileMou", { id, kind: "school_copy", path: "", name: "a.pdf" }], [ops, "fileMou", { id, kind: "final", path: "", name: "b.pdf", signedOn: DEMO_TODAY }]);
    expect(signed.message).toMatch(/signed and stored/);
    const mou = deccan(signed.state).signed!;
    expect(mou.body).toContain("11 Jan 2027");
    expect(mou.files.map((f) => f.kind)).toEqual(["school_copy", "final"]);
    const school = signed.state.schools.find((s) => s.id === "sch-deccan")!;
    expect(joiningSteps(signed.state, school).find((s) => s.key === "mou")?.isDone).toBe(true);
    expect(play(signed.state, [ops, "cancelMou", { id, reason: "A mistake was made." }]).ok).toBe(false);
  });
  it("is closed to other schools, mentors, Coordinators and the Programme Director", () => {
    const start = createInitialDemoState();
    const id = deccan(start).open!.id;
    for (const who of [other, mentor, coordinator, programme]) {
      expect(play(start, [who, "decideMou", { id, agree: true }]).ok).toBe(false);
      expect(play(start, [who, "saveMou", form()]).ok).toBe(false);
    }
    expect(play(start, [{ ...other, role: "principal" }, "fileMou", { id, kind: "school_copy", path: "", name: "a.pdf" }]).ok).toBe(false);
    expect(["principal", "ops", "programme", "admin"].every((r) => canOpenSchoolPage(r as "ops", "mou"))).toBe(true);
    expect(["mentor", "coordinator", "pillar_lead", "teacher"].some((r) => canOpenSchoolPage(r as "ops", "mou"))).toBe(false);
  });
  it("does not let the Principal close it, and keeps the signing date honest", () => {
    const start = createInitialDemoState();
    const id = deccan(start).open!.id;
    const agreed = play(start, [principal, "decideMou", { id, agree: true }]).state;
    expect(play(agreed, [principal, "fileMou", { id, kind: "final", path: "", name: "a.pdf", signedOn: DEMO_TODAY }]).ok).toBe(false);
    for (const signedOn of ["2026-12-01", "2027-01-20", ""]) expect(play(agreed, [ops, "fileMou", { id, kind: "final", path: "", name: "a.pdf", signedOn }]).ok).toBe(false);
  });
  it("starts a renewal only after the signed MOU ends", () => {
    const start = createInitialDemoState();
    expect(play(start, [ops, "saveMou", form({ schoolId: "sch-northstar", startsOn: "2027-02-01" })]).message).toMatch(/runs until/);
    const renewed = play(start, [ops, "saveMou", form({ schoolId: "sch-northstar", startsOn: "2027-02-21", endsOn: "2028-02-20" })]);
    expect(currentMous(renewed.state, "sch-northstar")).toMatchObject({ open: { version: 2, status: "draft" }, signed: { version: 1 } });
  });
  it("needs wording that Merapath has approved and that leaves nothing open", () => {
    const start = createInitialDemoState();
    const saved = play(start, [admin, "saveMouWording", { body: MOU_DRAFT }]);
    expect(saved.ok).toBe(true);
    expect(play(saved.state, [admin, "approveMouWording", { isApprovedByMerapath: true }]).message).toMatch(/square brackets/);
    expect(play(start, [ops, "saveMouWording", { body: MOU_DRAFT }]).ok).toBe(false);
    expect(play(start, [admin, "saveMouWording", { body: MOU_DRAFT.replace("{{services}}", "") }]).message).toMatch(/services/);
    const none = { ...start, mouTemplates: saved.state.mouTemplates.filter((t) => t.status === "draft") };
    const id = deccan(start).open!.id;
    expect(play(none, [ops, "cancelMou", { id, reason: "Starting again." }], [ops, "saveMou", form()], [ops, "sendMou", { id: "x" }]).ok).toBe(false);
    const draft = play(none, [ops, "cancelMou", { id, reason: "Starting again." }], [ops, "saveMou", form()]).state;
    expect(play(draft, [ops, "sendMou", { id: deccan(draft).open!.id }]).message).toMatch(/not approved yet/);
  });
});

describe("induction and orientation", () => {
  const when = { title: "Audit questions", about: "What the audit asks.", agenda: "", host: "Dr. Meera Iyer", on: "2027-01-05", at: "15:30", minutes: 45, meetingUrl: "https://meet.merapath.example/a", audience: ["principal"], schoolId: "sch-deccan" };

  it("counts each part once", () => {
    const start = createInitialDemoState();
    const all = play(start, ...INDUCTION.map((p) => [principal, "finishInductionPart", { schoolId: "sch-deccan", part: p.key }] as [ActingAs, "finishInductionPart", object]));
    expect(all.message).toMatch(/finished the induction/);
    expect(all.state.inductionReads.filter((r) => r.userId === principal.userId)).toHaveLength(INDUCTION.length);
    expect(play(start, [mentor, "finishInductionPart", { schoolId: "sch-horizon", part: "welcome" }]).ok).toBe(false);
    expect(play(start, [principal, "finishInductionPart", { schoolId: "sch-horizon", part: "welcome" }]).ok).toBe(false);
  });
  it("plans a session in India time for the right people only", () => {
    const planned = play(createInitialDemoState(), [ops, "saveOrientation", when]);
    const o = planned.state.orientations.at(-1)!;
    expect(o.startsAt).toBe("2027-01-05T10:00:00.000Z");
    expect(indiaParts(o.startsAt)).toEqual({ on: "2027-01-05", at: "15:30" });
    expect(sessionPeople(planned.state, o).map((p) => p.user.id)).toEqual(["u-d-principal"]);
    expect(schoolSessions(planned.state, other, "sch-horizon").some((x) => x.id === o.id)).toBe(false);
    expect(play(planned.state, [other, "joinOrientation", { schoolId: "sch-horizon", id: o.id, join: true }]).ok).toBe(false);
    expect(play(planned.state, [principal, "joinOrientation", { schoolId: "sch-deccan", id: o.id, join: true }]).ok).toBe(true);
    for (const bad of [{ on: "2026-12-01" }, { meetingUrl: "http://meet.example.com" }, { audience: [] }, { minutes: 5 }]) expect(play(planned.state, [ops, "saveOrientation", { ...when, ...bad }]).ok).toBe(false);
    for (const who of [programme, mentor, principal]) expect(play(planned.state, [who, "saveOrientation", when]).ok).toBe(false);
  });
  it("records who came, then opens feedback for them", () => {
    const start = createInitialDemoState();
    const came = [{ schoolId: "sch-lakeside", userId: "u-l-principal" }, { schoolId: "sch-horizon", userId: "u-h-principal" }];
    const held = play(start, [ops, "recordOrientation", { id: "or-4", attended: came, recordingUrl: "", materials: [] }]);
    // Horizon's Principal was not invited, so only one person counts.
    expect(held.message).toBe("Saved. 1 person attended.");
    const lakeside: ActingAs = { userId: "u-l-principal", role: "principal", schoolId: "sch-lakeside" };
    const rate = { schoolId: "sch-lakeside", id: "or-4", rating: 5, feedback: "" };
    expect(play(start, [lakeside, "rateOrientation", rate]).ok).toBe(false);
    expect(play(held.state, [lakeside, "rateOrientation", rate]).ok).toBe(true);
    const school = held.state.schools.find((s) => s.id === "sch-lakeside")!;
    expect(joiningSteps(held.state, school).find((s) => s.key === "orientation")?.isDone).toBe(true);
    expect(play(start, [ops, "recordOrientation", { id: "or-2", attended: [], recordingUrl: "", materials: [] }]).message).toMatch(/after it has started/);
  });
  it("turns a date and time in India into one moment", () => expect(fromIndia("2027-01-01", "00:15")).toBe("2026-12-31T18:45:00.000Z"));
});
