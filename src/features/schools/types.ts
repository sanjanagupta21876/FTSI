import type { ClassSection, TeamActions } from "@/features/team/types";
import type { MentorActions, Person } from "@/features/mentors/types";
import type { SchoolStatus } from "@/lib/constants/pillars";
import type { SchoolRole } from "@/lib/constants/roles";
import type { SchoolProfile } from "@/features/registrations/types";
import type { Reply } from "@/lib/outcome";

/** Setup items a person ticks. The system completes the others when their record exists. */
export const MANUAL_ONBOARDING: ReadonlySet<string> = new Set(["agreement_signed", "launch_date_set", "policy_acknowledged"]);

export type SchoolRow = {
  id: string;
  name: string;
  board: string;
  city: string;
  state: string;
  status: SchoolStatus;
  stage: string;
  mentorName: string | null;
  progress: number | null;
};

export type SetupItem = {
  id: string;
  key: string;
  label: string;
  isMandatory: boolean;
  isDone: boolean;
  doneBy: string | null;
  doneOn: string | null;
};

export type SchoolDetail = {
  id: string;
  name: string;
  board: string;
  city: string;
  state: string;
  code: string;
  status: SchoolStatus;
  registeredOn: string;
  teacherCount: number;
  studentCount: number;
  session: { label: string; startsOn: string; endsOn: string } | null;
  /** What the school wrote when it registered. Null when it never used the form. */
  profile: SchoolProfile | null;
  setup: SetupItem[];
  classes: ClassSection[];
  mentor: Person | null;
  proposedMentorName: string | null;
  team: Array<{ id: string; name: string; role: SchoolRole; since: string; status: "active" | "ended" }>;
  progress: { overall: number; pillars: Array<{ number: number; score: number | null }> } | null;
  /** Null when this person's role may not read the change log. */
  history: Array<{ id: string; at: string; person: string; summary: string }> | null;
};

export type SchoolPermissions = { create: boolean; edit: boolean; onboard: boolean; activate: boolean; propose: boolean; invite: boolean };

export type SchoolInput = { name: string; board: string; city: string; state: string; teacherCount: number };

export type SchoolActions = {
  updateSchool: (input: SchoolInput & { schoolId: string }) => Reply;
  setSession: (input: { schoolId: string; startYear: number }) => Reply;
  setSetupItem: (input: { schoolId: string; itemId: string; done: boolean }) => Reply;
  activateSchool: (input: { schoolId: string }) => Reply;
  setStatus: (input: { schoolId: string; status: "active" | "paused"; reason: string }) => Reply;
} & Pick<TeamActions, "addClass" | "removeClass"> &
  Pick<MentorActions, "proposeMentor">;
