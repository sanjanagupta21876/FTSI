"use client";

import { NoPermissionState } from "@/components/shared/states";
import { MentorsPage } from "@/features/mentors/components/mentors-page";
import type { MentorActions } from "@/features/mentors/types";
import { SchoolPage } from "@/features/schools/components/school-page";
import { SchoolsPage } from "@/features/schools/components/schools-page";
import type { SchoolActions } from "@/features/schools/types";
import { can } from "@/lib/auth/permissions";
import { DEMO_TODAY } from "@/lib/demo/clock";
import { activeMentorId, currentProgress, currentStageName } from "@/lib/workspace/selectors";
import type { Workspace } from "@/components/workspace/context";
import type { WorkspaceState } from "@/lib/workspace/types";
import { teamActions } from "@/components/workspace/school-team";
import { useWorkspace } from "@/components/workspace/context";

/* Demo Mode versions of the live pages: the same screens, fed from the sample data in this browser. */

type Run = Workspace["run"];

const userName = (state: WorkspaceState, id: string | undefined) => state.users.find((u) => u.id === id)?.fullName ?? null;
const listMentors = (state: WorkspaceState) => state.users.filter((u) => u.internalRoles.includes("mentor") && u.isActive).map((u) => ({ id: u.id, name: u.fullName }));

const mentorActions = (run: Run): MentorActions => ({
  proposeMentor: (input) => run("proposeMentor", input),
  decideMentor: (input) => run("decideMentor", input),
});

const schoolActions = (run: Run): SchoolActions => ({
  ...teamActions(run),
  ...mentorActions(run),
  updateSchool: (input) => run("updateSchool", input),
  setSession: (input) => run("setAcademicSession", input),
  setSetupItem: ({ schoolId, itemId }) => run("toggleOnboardingItem", { schoolId, itemId }),
  activateSchool: (input) => run("activateSchool", input),
  setStatus: (input) => run("setSchoolStatus", input),
});

export function AdminSchools() {
  const { state, session, run } = useWorkspace();
  return (
    <SchoolsPage
      schools={state.schools.map((s) => ({
        id: s.id, name: s.name, board: s.board, city: s.city, state: s.state, status: s.status,
        stage: currentStageName(state, s.id), mentorName: userName(state, activeMentorId(state, s.id)), progress: currentProgress(state, s.id).overall,
      }))}
      createSchool={can(session.role, "school.create") ? ({ name, board, city, state: region, udiseCode, teacherCount }) => run("createSchool", { name, board, city, state: region, udiseCode, teacherCount }) : undefined}
    />
  );
}

export function AdminSchoolDetail({ schoolId }: { schoolId: string }) {
  const { state, session, run } = useWorkspace();
  const s = state.schools.find((x) => x.id === schoolId);
  if (!s) return <NoPermissionState message="We could not find that school." backHref="/admin/schools" backLabel="Back to schools" />;

  const mentorId = activeMentorId(state, s.id);
  const proposal = state.mentorAssignments.find((a) => a.schoolId === s.id && a.status === "proposed");
  const progress = currentProgress(state, s.id);
  return (
    <SchoolPage
      today={DEMO_TODAY}
      mentors={listMentors(state)}
      actions={schoolActions(run)}
      may={{
        create: can(session.role, "school.create"), edit: can(session.role, "school.edit"), onboard: can(session.role, "school.onboard"),
        activate: can(session.role, "school.activate"), propose: can(session.role, "mentor.propose"), invite: can(session.role, "invitation.manage"),
      }}
      school={{
        id: s.id, name: s.name, board: s.board, city: s.city, state: s.state, code: s.udiseCode, status: s.status,
        registeredOn: s.registeredOn, teacherCount: s.teacherCount, studentCount: s.studentCount,
        session: { label: s.sessionLabel, startsOn: s.sessionStartsOn, endsOn: s.sessionEndsOn },
        profile: s.profile ?? null,
        setup: s.onboardingItems.map((i) => ({ id: i.id, key: i.key, label: i.label, isMandatory: i.isMandatory, isDone: i.status === "completed", doneBy: i.completedBy ?? null, doneOn: i.completedAt ?? null })),
        classes: s.classSections.map((c) => ({ id: c.id, grade: c.grade, section: c.section, girls: c.girlsCount, boys: c.boysCount })),
        mentor: mentorId ? { id: mentorId, name: userName(state, mentorId) ?? "Mentor" } : null,
        proposedMentorName: proposal ? userName(state, proposal.mentorId) : null,
        team: state.users.flatMap((u) => u.memberships.filter((m) => m.schoolId === s.id).map((m) => ({ id: m.id, name: u.fullName, role: m.role, since: m.startsOn, status: m.status }))),
        progress: progress.overall === null ? null : { overall: progress.overall, pillars: progress.pillars.map((p) => ({ number: p.pillarNumber, score: p.score })) },
        history: state.auditLog.filter((l) => l.schoolId === s.id).map((l) => ({ id: l.id, at: l.at, person: l.actorName, summary: l.summary })),
      }}
    />
  );
}

export function AdminMentors() {
  const { state, session, run } = useWorkspace();
  const proposals = state.mentorAssignments.filter((a) => a.status === "proposed");
  return (
    <MentorsPage
      today={DEMO_TODAY}
      may={{ propose: can(session.role, "mentor.propose"), decide: can(session.role, "mentor.decide") }}
      actions={mentorActions(run)}
      board={{
        mentors: listMentors(state),
        proposals: proposals.map((p) => ({
          id: p.id, schoolName: state.schools.find((s) => s.id === p.schoolId)?.name ?? "School", mentorName: userName(state, p.mentorId) ?? "Mentor",
          startsOn: p.startsOn, note: p.handoverNote ?? "",
        })),
        schools: state.schools.map((s) => {
          const mentorId = activeMentorId(state, s.id);
          const current = state.mentorAssignments.find((a) => a.schoolId === s.id && a.status === "active" && a.mentorId === mentorId);
          return {
            id: s.id, name: s.name, sessionEndsOn: s.sessionEndsOn, hasProposal: proposals.some((p) => p.schoolId === s.id),
            mentor: current ? { id: current.mentorId, name: userName(state, current.mentorId) ?? "Mentor", since: current.startsOn } : null,
          };
        }),
      }}
    />
  );
}
