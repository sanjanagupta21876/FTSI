import type { Reply } from "@/lib/outcome";

export type RegistrationStatus = "new" | "contacted" | "approved" | "declined";

/** What a school fills in. Work contacts of staff only, never anything about a student. */
export type RegistrationInput = {
  schoolName: string;
  board: string;
  city: string;
  state: string;
  udiseCode: string;
  lowestClass: number;
  highestClass: number;
  studentCount: number;
  teacherCount: number;
  principalName: string;
  principalEmail: string;
  coordinatorName: string;
  coordinatorEmail: string;
  coordinatorPhone: string;
  principalAgrees: boolean;
  auditDate1: string;
  auditDate2: string;
  note: string;
};

/** `trap` is a field people never see. Automatic tools fill it in. */
export type RegistrationSubmission = RegistrationInput & { id: string; trap: string };

export type Registration = RegistrationInput & {
  id: string;
  reference: string;
  status: RegistrationStatus;
  sentAt: string;
  notes: Array<{ at: string; by: string; text: string }>;
  declineReason: string | null;
  decidedBy: string | null;
  decidedAt: string | null;
  schoolId: string | null;
};

export type RegistrationActions = {
  addNote: (input: { id: string; text: string }) => Reply;
  markContacted: (input: { id: string }) => Reply;
  decline: (input: { id: string; reason: string }) => Reply;
  approve: (input: { id: string; isDifferentSchool: boolean }) => Reply;
};

/** The school's reference comes from the request id, so the form and the database always agree. */
export const referenceOf = (id: string) => `FTSI-${id.replaceAll("-", "").slice(0, 8).toUpperCase()}`;
export const isReference = (value: unknown): value is string => typeof value === "string" && /^FTSI-[0-9A-F]{8}$/.test(value);
