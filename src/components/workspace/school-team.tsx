"use client";

import { TeamPage } from "@/features/team/components/team-page";
import type { TeamActions } from "@/features/team/types";
import { ActionForm, Field, Section } from "@/components/shared/kit";
import { Input } from "@/components/ui/input";
import { can } from "@/lib/auth/permissions";
import { activeMentorId } from "@/lib/workspace/selectors";
import { SchoolInvitations } from "./people";
import { setupSteps } from "@/lib/workspace/setup";
import { useWorkspace, type Workspace } from "@/components/workspace/context";

export const teamActions = (run: Workspace["run"]): TeamActions => ({
  addClass: (input) => run("addClassSection", input),
  removeClass: (input) => run("removeClassSection", input),
  setPillarLead: (input) => run("setPillarLead", input),
  saveClub: (input) => run("saveClub", input),
});

export function SchoolTeam({ schoolId }: { schoolId: string }) {
  const { state, session, run } = useWorkspace();
  const school = state.schools.find((s) => s.id === schoolId);
  if (!school) return null;
  const name = (id: string | undefined) => state.users.find((u) => u.id === id)?.fullName;
  return (
    <>
    {school.needsYearCheck && can(session.role, "team.manage") && (
      <div className="mb-6">
        <Section title={`Check classes and staff for ${school.sessionLabel}`} description="Everything below was copied from last year. Correct the classes, pillar leads and clubs, then confirm.">
          <ActionForm submitLabel="Everything is checked" onSubmit={(v) => run("confirmNewYear", { schoolId, teacherCount: v.number("teachers") })}>
            <Field label="Number of teachers this year" className="max-w-60"><Input type="number" inputMode="numeric" min={0} name="teachers" defaultValue={school.teacherCount} /></Field>
          </ActionForm>
        </Section>
      </div>
    )}
    <TeamPage
      canEdit={["onboarding", "active"].includes(school.status) && can(session.role, "team.manage")}
      actions={teamActions(run)}
      stepsLeft={setupSteps(state, school).filter((s) => !s.isDone).length}
      invitations={<SchoolInvitations schoolId={schoolId} />}
      team={{
        schoolId,
        mentorName: name(activeMentorId(state, schoolId)) ?? null,
        people: state.users.flatMap((u) => u.memberships.filter((m) => m.schoolId === schoolId && m.status === "active").map((m) => ({ key: m.id, id: u.id, name: u.fullName, role: m.role }))),
        leads: Object.fromEntries(school.pillarLeads.map((l) => [l.pillarNumber, { id: l.userId, name: name(l.userId) ?? "Team member" }])),
        clubs: school.clubChapters.map((c) => ({ id: c.id, name: c.name, championId: c.teacherChampionId, championName: name(c.teacherChampionId) ?? "Not assigned", meetingDay: c.meetingDay })),
        classes: school.classSections.map((c) => ({ id: c.id, grade: c.grade, section: c.section, girls: c.girlsCount, boys: c.boysCount })),
      }}
    />
    </>
  );
}
