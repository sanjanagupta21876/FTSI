import { addPlainDays } from "@/lib/dates";
import { INDUCTION, fromIndia } from "@/lib/workspace/induction";
import { renderMou } from "@/lib/workspace/mou";
import { MOU_DRAFT } from "@/lib/workspace/mou-wording";
import type { InductionReadRecord, MouRecord, MouTemplateRecord, OrientationRecord, OrientationSeatRecord } from "@/lib/workspace/types";
import { SCHOOLS, USERS } from "./schools";

/* Invented for the demonstration. Merapath has not approved this wording. */
const SAMPLE_ANSWERS = [
  "Confidentiality continues for two years after this MOU ends. Merapath owns its training material and the School may use it during the MOU. (Sample text)",
  "Either side may end this MOU with 60 days of written notice. Work already delivered is paid for. (Sample text)",
  "The laws of India apply. (Sample text)",
];
let part = 0;
const SAMPLE_WORDING = MOU_DRAFT.replace(/\[[^\]]*\]/g, () => SAMPLE_ANSWERS[part++] ?? "");

export const MOU_TEMPLATES: MouTemplateRecord[] = [{ id: "mt-1", version: 1, status: "approved", body: SAMPLE_WORDING, approvedByName: "Ananya Kulkarni", approvedAt: "2026-03-20T06:00:00Z" }];

const OFFICE = "Vikram Deshmukh";
function mou(key: string, number: string, startsOn: string, endsOn: string, signedOn: string | null): MouRecord {
  const school = SCHOOLS.find((s) => s.id === `sch-${key}`)!;
  const principal = USERS.find((u) => u.memberships.some((m) => m.schoolId === school.id && m.role === "principal"))!.fullName;
  const sentOn = signedOn ? addPlainDays(signedOn, -5) : "2026-12-23";
  const agreedOn = signedOn && addPlainDays(signedOn, -2);
  const fields = {
    number, startsOn, endsOn, pillars: [1, 2, 3, 4, 5, 6], ftsiName: "Rajeshwari Nair", ftsiTitle: "Programme Director", schoolName: principal, schoolTitle: "Principal",
    commercialTerms: "The programme fee and the payment dates are in the sample quotation DEMO-1. Travel for FTSI staff is included.",
  };
  return {
    id: `mou-${key}-1`, schoolId: school.id, version: 1, status: signedOn ? "signed" : "review", ...fields, body: renderMou(SAMPLE_WORDING, fields, school),
    ...(agreedOn && signedOn ? { agreedByName: principal, agreedAt: `${agreedOn}T07:00:00Z`, signedOn } : {}),
    history: [
      { at: `${addPlainDays(sentOn, -1)}T09:00:00Z`, by: OFFICE, text: "Prepared" },
      { at: `${sentOn}T06:30:00Z`, by: OFFICE, text: "Sent to the Principal" },
      ...(agreedOn && signedOn ? [
        { at: `${agreedOn}T07:00:00Z`, by: principal, text: "The Principal agreed to the text" },
        { at: `${agreedOn}T10:00:00Z`, by: principal, text: "The school uploaded its signed copy" },
        { at: `${signedOn}T08:00:00Z`, by: OFFICE, text: "Signed by both sides" },
      ] : []),
    ],
    files: agreedOn && signedOn ? [
      { id: `mf-${key}-1`, kind: "school_copy", path: "", name: "MOU signed by school.pdf", byName: principal, at: `${agreedOn}T10:00:00Z` },
      { id: `mf-${key}-2`, kind: "final", path: "", name: "MOU signed.pdf", byName: OFFICE, at: `${signedOn}T08:00:00Z` },
    ] : [],
  };
}

/** Northstar's MOU ends within 60 days, and Deccan's waits for its Principal. */
export const MOUS: MouRecord[] = [
  mou("horizon", "MOU-DEMO0001", "2026-04-01", "2027-03-31", "2026-04-04"),
  mou("saraswati", "MOU-DEMO0002", "2026-04-06", "2027-03-31", "2026-04-10"),
  mou("northstar", "MOU-DEMO0003", "2026-04-20", "2027-02-20", "2026-04-22"),
  mou("lakeside", "MOU-DEMO0004", "2026-12-01", "2027-11-30", "2026-12-03"),
  mou("deccan", "MOU-DEMO0005", "2027-01-04", "2028-01-03", null),
];

const read = (key: string, userId: string, parts: number): InductionReadRecord[] => INDUCTION.slice(0, parts).map((p) => ({ schoolId: `sch-${key}`, userId, part: p.key }));
export const INDUCTION_READS: InductionReadRecord[] = [
  ...read("horizon", "u-h-principal", 7), ...read("horizon", "u-h-coord", 7), ...read("horizon", "u-h-lead", 7), ...read("horizon", "u-h-teacher", 3),
  ...read("saraswati", "u-s-principal", 7), ...read("saraswati", "u-s-coord", 7), ...read("northstar", "u-n-principal", 7), ...read("northstar", "u-n-coord", 5),
  ...read("lakeside", "u-l-principal", 7), ...read("lakeside", "u-l-coord", 7), ...read("deccan", "u-d-principal", 2),
];

const LEADERS: OrientationRecord["audience"] = ["principal", "coordinator"];
export const ORIENTATIONS: OrientationRecord[] = [
  {
    id: "or-1", schoolId: null, title: "Welcome to FTSI for school leaders", about: "How the year works and what the first 30 days look like.", agenda: "Welcome\nThe six pillars\nThe first 30 days\nQuestions",
    host: "Rajeshwari Nair", startsAt: fromIndia("2026-04-15", "16:00"), minutes: 60, meetingUrl: "https://meet.merapath.example/welcome", audience: LEADERS, status: "held",
    recordingUrl: "https://video.merapath.example/welcome-2026", materials: [{ label: "Slides", url: "https://files.merapath.example/welcome-slides" }],
  },
  {
    id: "or-2", schoolId: null, title: "Orientation for schools that joined this winter", about: "The MOU, the induction and the readiness audit, with time for your questions.", agenda: "Where your school stands\nPreparing for the audit\nQuestions",
    host: "Dr. Meera Iyer", startsAt: fromIndia("2026-12-30", "15:30"), minutes: 45, meetingUrl: "https://meet.merapath.example/winter", audience: LEADERS, status: "scheduled", materials: [],
  },
  {
    id: "or-4", schoolId: "sch-lakeside", title: "First questions from Lakeside", about: "An open hour before the readiness audit.", agenda: "",
    host: "Dr. Meera Iyer", startsAt: fromIndia("2026-12-24", "11:00"), minutes: 60, meetingUrl: "https://meet.merapath.example/lakeside", audience: LEADERS, status: "scheduled", materials: [],
  },
  {
    id: "or-3", schoolId: "sch-horizon", title: "Using the evidence checklist", about: "A short session for teachers on reports, photo links and consent.", agenda: "",
    host: "Dr. Meera Iyer", startsAt: fromIndia("2027-01-06", "14:00"), minutes: 30, meetingUrl: "https://meet.merapath.example/evidence", audience: ["coordinator", "pillar_lead", "teacher"], status: "scheduled", materials: [],
  },
];
const seat = (id: number, sessionId: string, key: string, userId: string, attended: boolean | null, rating?: number, feedback?: string): OrientationSeatRecord => ({ id: `os-${id}`, sessionId, schoolId: `sch-${key}`, userId, attended, rating, feedback });
export const ORIENTATION_SEATS: OrientationSeatRecord[] = [
  seat(1, "or-1", "horizon", "u-h-principal", true, 5, "Clear and short."), seat(2, "or-1", "horizon", "u-h-coord", true, 4),
  seat(3, "or-1", "saraswati", "u-s-principal", true, 4, "More time for questions would help."), seat(4, "or-1", "northstar", "u-n-principal", true), seat(5, "or-1", "northstar", "u-n-coord", false),
  seat(6, "or-2", "lakeside", "u-l-principal", null), seat(7, "or-2", "lakeside", "u-l-coord", null), seat(9, "or-4", "lakeside", "u-l-principal", null), seat(8, "or-3", "horizon", "u-h-teacher", null),
];
