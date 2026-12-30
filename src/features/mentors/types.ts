import type { Reply } from "@/lib/outcome";

export type Person = { id: string; name: string };

export type MentorBoard = {
  schools: Array<{ id: string; name: string; sessionEndsOn: string | null; mentor: (Person & { since: string }) | null; hasProposal: boolean }>;
  proposals: Array<{ id: string; schoolName: string; mentorName: string; startsOn: string; note: string }>;
  mentors: Person[];
};

export type MentorActions = {
  proposeMentor: (input: { schoolId: string; mentorId: string; startsOn: string; note: string }) => Reply;
  decideMentor: (input: { id: string; approve: boolean }) => Reply;
};
