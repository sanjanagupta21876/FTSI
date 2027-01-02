import type { Reply } from "@/lib/outcome";
import type { INNOVATION_LAB, INTERNET, InitiativeKey, SCHOOL_CATEGORIES, StudentGroup, SurveyAnswer, SurveyKey } from "./options";

/** Clarification: FTSI asked the school a question and waits for the answer. */
export type RegistrationStatus = "new" | "contacted" | "clarification" | "approved" | "declined";

/**
 * What the school tells about itself. Approval copies it to the school's record. It holds totals and the
 * school's own contact details, never a person's name.
 */
export type SchoolProfile = {
  address: string;
  pinCode: string;
  website: string;
  schoolEmail: string;
  schoolPhone: string;
  category: keyof typeof SCHOOL_CATEGORIES;
  affiliationNo: string;
  medium: string;
  establishedYear: number | null;
  nonTeachingCount: number;
  sectionCount: number;
  studentGroups: Record<StudentGroup, number | null>;
  computerLabs: number;
  scienceLabs: number;
  smartClassrooms: number;
  internet: keyof typeof INTERNET;
  innovationLab: keyof typeof INNOVATION_LAB;
  digitalTools: string;
  otherFacilities: string;
  initiatives: InitiativeKey[];
  pillars: number[];
  topPillar: number;
  expectations: string;
  survey: Record<SurveyKey, SurveyAnswer>;
  improve: string;
};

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
  profile: SchoolProfile;
};

/** `trap` is a field people never see. Automatic tools fill it in. */
export type RegistrationSubmission = RegistrationInput & { id: string; trap: string };

export type RegistrationEvent = { at: string; by: string | null; kind: "contacted" | "question" | "answer" | "approved" | "declined"; text: string | null };

export type Registration = Omit<RegistrationInput, "profile"> & {
  /** Null for a registration sent before these questions were asked. */
  profile: SchoolProfile | null;
  history: RegistrationEvent[];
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
  ask: (input: { id: string; question: string }) => Reply;
  /** With `sendInvitations` the Principal and the Coordinator are invited at once. */
  approve: (input: { id: string; isDifferentSchool: boolean; sendInvitations: boolean }) => Reply;
};

/** What a school sees about its own registration. Office notes and reasons are left out. */
export type RegistrationView = { reference: string; schoolName: string; status: RegistrationStatus; sentAt: string; question: string | null; isInvited: boolean };
export type RegistrationLookup = { reference: string; email: string };
export type LookupReply = { ok: true; view: RegistrationView } | { ok: false; message: string };
export const NOT_FOUND_MESSAGE = "We could not find a registration with this reference and email address. Check both and try again.";

/** The school's reference comes from the request id, so the form and the database always agree. */
export const referenceOf = (id: string) => `FTSI-${id.replaceAll("-", "").slice(0, 8).toUpperCase()}`;
export const isReference = (value: unknown): value is string => typeof value === "string" && /^FTSI-[0-9A-F]{8}$/.test(value);
