import { describe, expect, it } from "vitest";
import { canOpenAdminSection, canOpenSchoolPage } from "@/lib/auth/permissions";
import { ALL_ROLES, SCHOOL_ROLES } from "@/lib/constants/roles";
import { backToSchools, getBottomNavItems, getInternalNavItems, getMentorNavItems, getSchoolNavItems } from "./navigation";

const S = "/school/s1";
const pages = ["approvals", "tasks", "audit", "plan", "calendar", "activities", "lab", "evidence", "scorecards", "year-end", "actions", "team", "induction", "mou"];
const hrefs = (items: Array<{ href: string }>) => items.map((i) => i.href);

describe("school menu", () => {
  it.each(ALL_ROLES)("shows %s exactly the pages they can open", (role) => {
    expect(hrefs(getSchoolNavItems("s1", role))).toEqual([S, ...pages.filter((p) => canOpenSchoolPage(role, p)).map((p) => `${S}/${p}`)]);
  });
  it("keeps each role's pages", () => {
    const labels = (role: (typeof SCHOOL_ROLES)[number]) => getSchoolNavItems("s1", role).map((i) => i.label);
    expect(labels("teacher")).toEqual(["Home", "My tasks", "Calendar", "Activities", "Evidence", "Mentor and actions", "Induction"]);
    expect(labels("pillar_lead")).toHaveLength(12);
    expect(labels("coordinator")).toHaveLength(13);
    expect(labels("principal")).toHaveLength(15);
    expect(labels("coordinator")).not.toContain("MOU");
    expect(getSchoolNavItems("s1", "mentor").map((i) => i.label)).not.toContain("MOU");
  });
  it("groups the menu and never leaves a group empty", () => {
    const groups = (role: (typeof SCHOOL_ROLES)[number]) => [...new Set(getSchoolNavItems("s1", role).map((i) => i.group))];
    expect(groups("coordinator")).toEqual([undefined, "Plan", "Do", "Prove", "School"]);
  });
  it("puts Approvals under Home with a count, for the principal only", () => {
    expect(getSchoolNavItems("s1", "principal", { approvals: 2 })[1]).toMatchObject({ label: "Approvals", count: 2 });
    expect(hrefs(getSchoolNavItems("s1", "coordinator", { approvals: 2 }))).not.toContain(`${S}/approvals`);
  });
});

describe("phone bar", () => {
  const bar = (role: (typeof SCHOOL_ROLES)[number]) => getBottomNavItems(role, getSchoolNavItems("s1", role)).map((i) => i.label);
  it("has the four links chosen for each role", () => {
    expect(bar("teacher")).toEqual(["Home", "Activities", "Calendar", "Evidence"]);
    expect(bar("pillar_lead")).toEqual(["Home", "Activities", "Calendar", "Evidence"]);
    expect(bar("coordinator")).toEqual(["Home", "Calendar", "Activities", "Evidence"]);
    expect(bar("principal")).toEqual(["Home", "Approvals", "Scorecards", "Calendar"]);
    expect(getBottomNavItems("mentor", getMentorNavItems()).map((i) => i.shortLabel ?? i.label)).toEqual(["Schools", "Reviews", "Notifications", "Profile"]);
    for (const role of ["admin", "programme", "ops"] as const) expect(getBottomNavItems(role, getInternalNavItems([role]))).toHaveLength(4);
  });
});

describe("office menu", () => {
  it.each(["admin", "programme", "ops"] as const)("shows %s only allowed sections", (role) => {
    const items = getInternalNavItems([role]);
    const sections = ["overview", "schools", "registrations", "mous", "onboarding", "orientation", "mentors", "scorecards", "users", "audit-log", "settings"] as const;
    expect(hrefs(items)).toEqual(sections.filter((s) => canOpenAdminSection([role], s)).map((s) => (s === "overview" ? "/admin" : `/admin/${s}`)));
  });
  it("sends FTSI staff back to their school list", () => {
    expect(backToSchools("mentor")).toBe("/mentor");
    expect(backToSchools("ops")).toBe("/admin/schools");
    expect(backToSchools("teacher")).toBeUndefined();
  });
});
