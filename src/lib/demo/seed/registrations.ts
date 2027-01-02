import type { RegistrationRecord } from "@/lib/workspace/types";
import { referenceOf, type SchoolProfile } from "@/features/registrations/types";

const profile = (over: Partial<SchoolProfile>): SchoolProfile => ({
  address: "14 Sample Road", pinCode: "440001", website: "", schoolEmail: "office@riverstone.example", schoolPhone: "+91 00000 22030", category: "private",
  affiliationNo: "", medium: "English", establishedYear: null, nonTeachingCount: 18, sectionCount: 36,
  studentGroups: { primary: null, middle: null, secondary: null, senior: null },
  computerLabs: 1, scienceLabs: 3, smartClassrooms: 8, internet: "some", innovationLab: "none", digitalTools: "", otherFacilities: "",
  initiatives: [], pillars: [1, 2], topPillar: 2, expectations: "", improve: "Teacher confidence with AI tools.",
  survey: { digital: "partly", teachers: "no", students: "partly", labs: "no", cyber: "partly", leadership: "yes", partners: "no" }, ...over,
});

/** Given to the sample schools that joined through the form. */
export const LAKESIDE_PROFILE = profile({ pinCode: "682001", schoolEmail: "office@lakeside.example", schoolPhone: "+91 00000 22040", pillars: [1, 2, 3, 6], topPillar: 1, initiatives: ["stem"] });
export const DECCAN_PROFILE = profile({ pinCode: "500001", schoolEmail: "office@deccan.example", schoolPhone: "+91 00000 22050", computerLabs: 2, innovationLab: "atl", internet: "most", pillars: [1, 2, 3, 4, 5, 6], topPillar: 3, initiatives: ["stem", "innovation"], survey: { digital: "yes", teachers: "no", students: "yes", labs: "yes", cyber: "no", leadership: "yes", partners: "no" }, improve: "Cyber safety lessons for every class." });

const request = (n: number, row: Omit<RegistrationRecord, "id" | "reference" | "principalAgrees" | "profile" | "history" | "notes" | "declineReason" | "decidedBy" | "decidedAt" | "schoolId"> & Partial<RegistrationRecord>): RegistrationRecord => {
  const id = `${String(n).repeat(8)}-0000-4000-8000-000000000000`;
  return { id, reference: referenceOf(id), principalAgrees: true, profile: null, history: [], notes: [], declineReason: null, decidedBy: null, decidedAt: null, schoolId: null, ...row };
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
    profile: profile({ website: "https://riverstone.example", establishedYear: 1994, studentGroups: { primary: 520, middle: 330, secondary: 220, senior: 170 }, innovationLab: "atl", digitalTools: "An online classroom for Classes 9 to 12", initiatives: ["stem", "innovation"], pillars: [1, 2, 3, 6], topPillar: 1, expectations: "Training for our teachers before the new session." }),
  }),
  request(2, {
    status: "contacted", sentAt: "2026-12-24T09:15:00Z",
    schoolName: "Lakeside Model School", board: "CBSE", city: "Kochi", state: "Kerala", udiseCode: "",
    lowestClass: 6, highestClass: 12, studentCount: 700, teacherCount: 38,
    principalName: "Thomas Varghese", principalEmail: "principal@lakeside.example",
    coordinatorName: "Leena Mathew", coordinatorEmail: "leena.mathew@lakeside.example", coordinatorPhone: "+91 00000 22032",
    profile: LAKESIDE_PROFILE,
    history: [{ at: "2026-12-26T06:30:00Z", by: "Ananya Kulkarni", kind: "contacted", text: null }],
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
