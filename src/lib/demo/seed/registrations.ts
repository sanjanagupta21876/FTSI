import type { RegistrationRecord } from "@/lib/workspace/types";
import { referenceOf } from "@/features/registrations/types";

const request = (n: number, row: Omit<RegistrationRecord, "id" | "reference" | "principalAgrees" | "notes" | "declineReason" | "decidedBy" | "decidedAt" | "schoolId"> & Partial<RegistrationRecord>): RegistrationRecord => {
  const id = `${String(n).repeat(8)}-0000-4000-8000-000000000000`;
  return { id, reference: referenceOf(id), principalAgrees: true, notes: [], declineReason: null, decidedBy: null, decidedAt: null, schoolId: null, ...row };
};

/** Fictional schools and people. Phone numbers and .example addresses cannot belong to anyone. */
export const REGISTRATIONS: RegistrationRecord[] = [
  request(3, {
    status: "new", sentAt: "2026-12-28T04:40:00Z",
    schoolName: "Riverstone Public School", board: "CBSE", city: "Nagpur", state: "Maharashtra", udiseCode: "00000000301",
    lowestClass: 1, highestClass: 12, studentCount: 1240, teacherCount: 62,
    principalName: "Farida Sheikh", principalEmail: "principal@riverstone.example",
    coordinatorName: "Nikhil Barve", coordinatorEmail: "nikhil.barve@riverstone.example", coordinatorPhone: "+91 00000 22031",
    auditDate1: "2027-01-12", auditDate2: "2027-01-19", note: "Our computer lab is free on both mornings.",
  }),
  request(2, {
    status: "contacted", sentAt: "2026-12-24T09:15:00Z",
    schoolName: "Lakeside Model School", board: "CBSE", city: "Kochi", state: "Kerala", udiseCode: "",
    lowestClass: 6, highestClass: 12, studentCount: 700, teacherCount: 38,
    principalName: "Thomas Varghese", principalEmail: "principal@lakeside.example",
    coordinatorName: "Leena Mathew", coordinatorEmail: "leena.mathew@lakeside.example", coordinatorPhone: "+91 00000 22032",
    auditDate1: "2027-01-08", auditDate2: "2027-01-15", note: "",
    notes: [{ at: "2026-12-26T06:30:00Z", by: "Ananya Kulkarni", text: "Called the school. Checking if this is the same Lakeside that is already with us." }],
  }),
  request(1, {
    status: "declined", sentAt: "2026-12-14T07:05:00Z",
    schoolName: "Little Steps Preschool", board: "Other", city: "Nashik", state: "Maharashtra", udiseCode: "",
    lowestClass: 1, highestClass: 2, studentCount: 90, teacherCount: 8,
    principalName: "Sunita Rane", principalEmail: "principal@littlesteps.example",
    coordinatorName: "Alka Gite", coordinatorEmail: "alka.gite@littlesteps.example", coordinatorPhone: "+91 00000 22033",
    auditDate1: "2027-01-06", auditDate2: "2027-01-07", note: "",
    declineReason: "The programme is for schools with Classes 6 to 12.", decidedBy: "Ananya Kulkarni", decidedAt: "2026-12-16",
  }),
];
