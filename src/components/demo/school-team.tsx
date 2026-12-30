"use client";

import { TeamPage } from "@/features/team/components/team-page";
import type { TeamActions } from "@/features/team/types";
import { can } from "@/lib/auth/permissions";
import { activeMentorId } from "@/lib/demo/selectors";
import type { DemoStore } from "@/lib/demo/store";
import { useDemoSession } from "./shell";

export const teamActions = (run: DemoStore["run"]): TeamActions => ({
  addClass: (input) => run("addClassSection", input),
  removeClass: (input) => run("removeClassSection", input),
  setPillarLead: (input) => run("setPillarLead", input),
  saveClub: (input) => run("saveClub", input),
});

export function SchoolTeam({ schoolId }: { schoolId: string }) {
  const { state, session, run } = useDemoSession();
  const school = state.schools.find((s) => s.id === schoolId);
  if (!school) return null;
  const name = (id: string | undefined) => state.users.find((u) => u.id === id)?.fullName;
  return (
    <TeamPage
      canEdit={["onboarding", "active"].includes(school.status) && can(session.role, "team.manage")}
      actions={teamActions(run)}
      team={{
        schoolId,
        mentorName: name(activeMentorId(state, schoolId)) ?? null,
        people: state.users.flatMap((u) => u.memberships.filter((m) => m.schoolId === schoolId && m.status === "active").map((m) => ({ key: m.id, id: u.id, name: u.fullName, role: m.role }))),
        leads: Object.fromEntries(school.pillarLeads.map((l) => [l.pillarNumber, { id: l.userId, name: name(l.userId) ?? "Team member" }])),
        clubs: school.clubChapters.map((c) => ({ id: c.id, name: c.name, championId: c.teacherChampionId, championName: name(c.teacherChampionId) ?? "Not assigned", meetingDay: c.meetingDay })),
        classes: school.classSections.map((c) => ({ id: c.id, grade: c.grade, section: c.section, girls: c.girlsCount, boys: c.boysCount })),
      }}
    />
  );
}
