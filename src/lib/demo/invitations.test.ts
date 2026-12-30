import { describe, expect, it } from "vitest";
import { readPastedPeople } from "@/features/invitations/schema";
import { invitableRoles } from "@/lib/auth/permissions";
import { isSetupReady, officeSteps, setupSteps } from "@/lib/workspace/setup";
import type { ActingAs, WorkspaceState } from "@/lib/workspace/types";
import { execute, type CommandInput, type CommandName } from "./engine";
import { createInitialDemoState } from "./seed";

const coordinator: ActingAs = { userId: "u-h-coord", role: "coordinator", schoolId: "sch-horizon" };
const ops: ActingAs = { userId: "u-ops", role: "ops", schoolId: null };
const run = <K extends CommandName>(state: WorkspaceState, session: ActingAs, name: K, input: CommandInput<K>) => execute({ ...state, session }, name, input);
const person = { fullName: "Asha Verma", email: "asha.verma@horizon.example" };

describe("invitations", () => {
  const state = createInitialDemoState();

  it("lets a coordinator invite only teachers and pillar leads, only to their own school", () => {
    expect(invitableRoles("coordinator")).toEqual(["pillar_lead", "teacher"]);
    expect(run(state, coordinator, "createInvitation", { ...person, role: "teacher", schoolId: "sch-horizon" }).outcome.ok).toBe(true);
    for (const [role, schoolId] of [["principal", "sch-horizon"], ["ops", null], ["mentor", null], ["teacher", "sch-northstar"]] as const)
      expect(run(state, coordinator, "createInvitation", { ...person, role, schoolId }).outcome.ok, role).toBe(false);
  });

  it("keeps office roles with the administrator", () => {
    expect(run(state, ops, "createInvitation", { ...person, role: "mentor", schoolId: null }).outcome.ok).toBe(true);
    expect(run(state, ops, "createInvitation", { ...person, role: "admin", schoolId: null }).outcome.ok).toBe(false);
    for (const role of ["teacher", "principal", "mentor", "pillar_lead", "programme"] as const) expect(invitableRoles(role)).toEqual([]);
  });

  it("cancels and renews an invitation", () => {
    const made = run(state, coordinator, "createInvitation", { ...person, role: "teacher", schoolId: "sch-horizon" }).state;
    const id = made.invitations[0]!.id;
    const cancelled = run(made, coordinator, "revokeInvitation", { id }).state;
    expect(cancelled.invitations[0]!.status).toBe("revoked");
    expect(run(cancelled, coordinator, "resendInvitation", { id }).outcome.message).toMatch(/cancelled/);
    expect(run(made, coordinator, "resendInvitation", { id }).outcome.ok).toBe(true);
  });

  it("reads a pasted list and explains each problem", () => {
    const rows = readPastedPeople('Asha Verma, asha@s.example\n\nravi@s.example\tRavi Nair\nAsha Again;ASHA@s.example\nNo Email\nBo, bo@s.example\n"Mehta, Dev",known@s.example', new Set(["known@s.example"]));
    expect(rows.map((r) => [r.line, r.fullName, !!r.problem])).toEqual([[1, "Asha Verma", false], [3, "Ravi Nair", false], [4, "Asha Again", true], [5, "No Email", true], [6, "Bo", true], [7, "Mehta Dev", true]]);
  });
});

describe("school setup", () => {
  it("shows what is left and what FTSI does", () => {
    const state = createInitialDemoState();
    const school = state.schools.find((s) => s.id === "sch-deccan")!;
    expect(isSetupReady(school)).toBe(false);
    expect(setupSteps(state, school).filter((s) => s.isRequired).map((s) => s.key)).toEqual(["details", "classes", "launch"]);
    expect(officeSteps(state, school).find((s) => s.key === "mentor")!.detail).toBe("FTSI is doing this");
  });
});
