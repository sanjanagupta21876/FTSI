import { describe, expect, it } from "vitest";
import { DEMO_TODAY } from "@/lib/demo/clock";
import { answerRegistration, checkRegistration, execute, submitRegistration } from "@/lib/demo/engine";
import { createInitialDemoState } from "@/lib/demo/seed";
import type { ActingAs, WorkspaceState } from "@/lib/workspace/types";
import { newId } from "@/lib/utils";
import { findDuplicates } from "@/features/registrations/duplicates";
import { TRAP_MESSAGE, registrationSchema } from "@/features/registrations/schema";
import { LAKESIDE_PROFILE } from "@/lib/demo/seed/registrations";
import { NOT_FOUND_MESSAGE, isReference, referenceOf, type RegistrationSubmission } from "@/features/registrations/types";

const ops: ActingAs = { userId: "u-ops", role: "ops", schoolId: null };
const form = (over: Partial<RegistrationSubmission> = {}): RegistrationSubmission => ({
  id: newId(), trap: "", schoolName: "Test Valley School", board: "CBSE", city: "Sampletown", state: "Sample State", udiseCode: "00000000999",
  lowestClass: 1, highestClass: 12, studentCount: 800, teacherCount: 40, principalName: "Sample Principal", principalEmail: "Principal@valley.example",
  coordinatorName: "Sample Coordinator", coordinatorEmail: "coordinator@valley.example", coordinatorPhone: "+91 00000 12345", principalAgrees: true,
  auditDate1: "2027-01-12", auditDate2: "2027-01-13", note: "", profile: LAKESIDE_PROFILE, ...over,
});
const problem = (over: Partial<RegistrationSubmission>) => {
  const result = registrationSchema(DEMO_TODAY).full.safeParse(form(over));
  return result.success ? null : result.error.issues[0]?.message;
};
const doAs = (state: WorkspaceState, session: ActingAs, ...command: [Parameters<typeof execute>[1], never]) => execute({ ...state, session }, ...command);

describe("registration form rules", () => {
  it("accepts a complete form, with or without a UDISE code", () => {
    expect(problem({})).toBeNull();
    expect(problem({ udiseCode: "" })).toBeNull();
  });
  it.each<[string, Partial<RegistrationSubmission>, RegExp]>([
    ["a short UDISE code", { udiseCode: "123" }, /11 digits/],
    ["classes in the wrong order", { lowestClass: 9, highestClass: 6 }, /highest class/i],
    ["an empty student count", { studentCount: NaN }, /number of students/],
    ["a missing agreement", { principalAgrees: false }, /Principal agrees/],
    ["a bad email", { coordinatorEmail: "someone" }, /valid work email/],
    ["a short phone number", { coordinatorPhone: "12345" }, /10 to 13 digits/],
    ["a past date", { auditDate1: DEMO_TODAY }, /within the next 90 days/],
    ["a far date", { auditDate2: "2027-06-01" }, /within the next 90 days/],
    ["a Sunday", { auditDate1: "2027-01-10" }, /Sunday/],
    ["the same date twice", { auditDate2: "2027-01-12" }, /two different/],
    ["contact details in the note", { note: "Write to someone@home.example" }, /Remove email/],
    ["a short PIN code", { profile: { ...LAKESIDE_PROFILE, pinCode: "123" } }, /6 digits/],
    ["no pillar", { profile: { ...LAKESIDE_PROFILE, pillars: [] } }, /at least one pillar/],
    ["a top pillar that was not chosen", { profile: { ...LAKESIDE_PROFILE, pillars: [1], topPillar: 4 } }, /one of those you chose/],
    ["class groups above the total", { profile: { ...LAKESIDE_PROFILE, studentGroups: { primary: 900, middle: null, secondary: null, senior: null } } }, /add up to more/],
  ])("refuses %s", (_, over, message) => expect(problem(over)).toMatch(message));
});

describe("registrations in Demo Mode", () => {
  it("records one request, even when it is sent twice", () => {
    const start = createInitialDemoState();
    const input = form();
    const once = submitRegistration(start, input);
    const twice = submitRegistration(once.state, input);
    expect(once.outcome.ok && twice.outcome.ok).toBe(true);
    expect(twice.state.registrations).toHaveLength(start.registrations.length + 1);
    expect(twice.state.registrations[0]).toMatchObject({ status: "new", reference: referenceOf(input.id), principalEmail: "principal@valley.example" });
    expect(isReference(referenceOf(input.id))).toBe(true);
  });
  it("refuses automatic tools and a fourth request on one day", () => {
    let state = createInitialDemoState();
    expect(submitRegistration(state, form({ trap: "x" })).outcome).toEqual({ ok: false, message: TRAP_MESSAGE });
    for (let i = 0; i < 3; i++) state = submitRegistration(state, form()).state;
    expect(submitRegistration(state, form()).outcome.ok).toBe(false);
  });
  it("approves once, and prepares the school and two invitations", () => {
    const input = form();
    const { state } = submitRegistration(createInitialDemoState(), input);
    const approve = { id: input.id, isDifferentSchool: false, sendInvitations: false } as never;
    const first = doAs(state, ops, "approveRegistration", approve);
    const second = doAs(first.state, ops, "approveRegistration", approve);
    expect(first.outcome.ok && second.outcome.ok).toBe(true);
    const made = second.state.schools.filter((s) => s.name === input.schoolName);
    expect(made).toHaveLength(1);
    expect(made[0]?.status).toBe("onboarding");
    expect(second.state.invitations.filter((i) => i.schoolId === made[0]?.id).map((i) => i.role).sort()).toEqual(["coordinator", "principal"]);
  });
  it("needs a confirmation for the same name and city, and never repeats a UDISE code", () => {
    const start = createInitialDemoState();
    const lakeside = start.registrations.find((r) => r.schoolName === "Lakeside Model School")!;
    const schools = start.schools.map((s) => ({ id: s.id, name: s.name, city: s.city, code: s.udiseCode }));
    expect(findDuplicates(lakeside, schools, start.registrations).schools.map((d) => d.reason)).toEqual(["name"]);
    expect(doAs(start, ops, "approveRegistration", { id: lakeside.id, isDifferentSchool: false, sendInvitations: false } as never).outcome.ok).toBe(false);
    expect(doAs(start, ops, "approveRegistration", { id: lakeside.id, isDifferentSchool: true, sendInvitations: false } as never).outcome.ok).toBe(true);

    const [a, b] = [form(), form({ schoolName: "Another Name School" })];
    const both = submitRegistration(submitRegistration(start, a).state, b).state;
    const approved = doAs(both, ops, "approveRegistration", { id: a.id, isDifferentSchool: false, sendInvitations: false } as never).state;
    expect(doAs(approved, ops, "approveRegistration", { id: b.id, isDifferentSchool: true, sendInvitations: false } as never).outcome.message).toMatch(/UDISE/);
  });
  it("is closed to everyone but Admin and Operations", () => {
    const state = createInitialDemoState();
    const input = { id: state.registrations[0]!.id, isDifferentSchool: false, sendInvitations: false } as never;
    for (const session of [{ userId: "u-director", role: "programme", schoolId: null }, { userId: "u-h-principal", role: "principal", schoolId: "sch-horizon" }] as ActingAs[])
      expect(doAs(state, session, "approveRegistration", input).outcome.ok).toBe(false);
  });
  it("keeps the reason when it declines, and does not decide twice", () => {
    const state = createInitialDemoState();
    const id = state.registrations[0]!.id;
    const declined = doAs(state, ops, "declineRegistration", { id, reason: "The school asked to stop." } as never);
    expect(declined.state.registrations[0]).toMatchObject({ status: "declined", declineReason: "The school asked to stop." });
    expect(doAs(declined.state, ops, "approveRegistration", { id, isDifferentSchool: false, sendInvitations: false } as never).outcome.ok).toBe(false);
  });
  it("asks the school a question, takes one answer and keeps both", () => {
    const input = form();
    const by = { reference: referenceOf(input.id), email: "PRINCIPAL@valley.example" };
    const sent = submitRegistration(createInitialDemoState(), input).state;
    const asked = doAs(sent, ops, "askRegistration", { id: input.id, question: "How many labs are ready to use?" } as never).state;
    expect(checkRegistration(asked, by)).toMatchObject({ ok: true, view: { status: "clarification", question: "How many labs are ready to use?", isInvited: false } });
    const answered = answerRegistration(asked, { ...by, answer: "Two labs are ready." });
    expect(answered.outcome.ok).toBe(true);
    expect(answered.state.registrations[0]?.history.map((h) => h.kind)).toEqual(["question", "answer"]);
    expect(answerRegistration(answered.state, { ...by, answer: "Once more." }).outcome.ok).toBe(false);
  });
  it("says the same for a wrong reference and a wrong email address", () => {
    const input = form();
    const { state } = submitRegistration(createInitialDemoState(), input);
    const wrong = { ok: false, message: NOT_FOUND_MESSAGE };
    expect(checkRegistration(state, { reference: referenceOf(input.id), email: "other@valley.example" })).toEqual(wrong);
    expect(checkRegistration(state, { reference: "FTSI-00000000", email: "principal@valley.example" })).toEqual(wrong);
  });
  it("sends the invitations only when asked, and copies what the school wrote", () => {
    const input = form();
    const { state } = submitRegistration(createInitialDemoState(), input);
    for (const [sendInvitations, status] of [[false, "prepared"], [true, "pending"]] as const) {
      const done = doAs(state, ops, "approveRegistration", { id: input.id, isDifferentSchool: false, sendInvitations } as never).state;
      const school = done.schools.find((s) => s.name === input.schoolName);
      expect(school?.profile).toEqual(LAKESIDE_PROFILE);
      expect(done.invitations.filter((i) => i.schoolId === school?.id).map((i) => i.status)).toEqual([status, status]);
    }
  });
});
