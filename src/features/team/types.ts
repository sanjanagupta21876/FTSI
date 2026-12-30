import type { Person } from "@/features/mentors/types";
import type { SchoolRole } from "@/lib/constants/roles";
import type { Reply } from "@/lib/outcome";

export const MEETING_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

/** Totals only. Student names are never stored. */
export type ClassSection = { id: string; grade: number; section: string; girls: number; boys: number };
export type Club = { id: string; name: string; championId: string; championName: string; meetingDay: string };

export type SchoolTeamView = {
  schoolId: string;
  mentorName: string | null;
  people: Array<Person & { key: string; role: SchoolRole }>;
  /** Lead of each pillar number. */
  leads: Record<number, Person | undefined>;
  clubs: Club[];
  classes: ClassSection[];
};

export type TeamActions = {
  addClass: (input: { schoolId: string; grade: number; section: string; girls: number; boys: number }) => Reply;
  removeClass: (input: { schoolId: string; id: string }) => Reply;
  setPillarLead: (input: { schoolId: string; pillarNumber: number; userId: string | null }) => Reply;
  saveClub: (input: { schoolId: string; id: string | null; name: string; championId: string; meetingDay: string }) => Reply;
};
