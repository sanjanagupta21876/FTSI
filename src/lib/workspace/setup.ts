import { activeMentorId, schoolStaff } from "./selectors";
import type { SchoolRecord, WorkspaceState } from "./types";

/** The four student clubs of the Toolkit. */
export const STUDENT_CLUBS = ["Cyber Security Club", "Responsible AI Club", "Innovation and Young Inventors Club", "Industry Explorers Club"] as const;

export type SetupStepKey = "details" | "classes" | "teachers" | "leads" | "clubs" | "dates" | "launch" | "privacy";
export type SetupStep = { key: SetupStepKey; title: string; detail: string; isDone: boolean; /** Needed before FTSI can activate the school. */ isRequired: boolean; who: string };
export type OfficeStep = { key: string; title: string; detail: string; isDone: boolean };

const item = (school: SchoolRecord, key: string) => school.onboardingItems.find((i) => i.key === key)?.status === "completed";

/** What the school does itself, in order. */
export function setupSteps(state: WorkspaceState, school: SchoolRecord): SetupStep[] {
  const staff = schoolStaff(state, school.id);
  const teachers = staff.filter((u) => u.memberships.some((m) => m.schoolId === school.id && m.status === "active" && (m.role === "teacher" || m.role === "pillar_lead"))).length;
  const invited = state.invitations.filter((i) => i.schoolId === school.id && i.status === "pending" && (i.role === "teacher" || i.role === "pillar_lead")).length;
  const dates = state.blockedDates.filter((b) => b.schoolId === school.id);
  const exams = dates.filter((b) => b.kind === "exam" || b.kind === "practical").length;
  const holidays = dates.filter((b) => b.kind === "holiday").length;
  const clubs = school.clubChapters.filter((c) => c.teacherChampionId).length;
  const who = "Coordinator or Principal";
  return [
    { key: "details", title: "School details", detail: school.teacherCount ? `${school.board}, ${school.city}. ${school.teacherCount} teachers.` : "Check the name, place and number of teachers.", isDone: school.teacherCount > 0, isRequired: true, who },
    { key: "classes", title: "Classes and sections", detail: school.classSections.length ? `${school.classSections.length} sections, ${school.studentCount} students.` : "Add each section with the number of girls and boys.", isDone: school.classSections.length > 0, isRequired: true, who },
    { key: "teachers", title: "Invite teachers", detail: `${teachers} joined, ${invited} invited.`, isDone: teachers > 0, isRequired: false, who: "Coordinator" },
    { key: "leads", title: "Six pillar leads", detail: `${school.pillarLeads.length} of 6 chosen.`, isDone: school.pillarLeads.length === 6, isRequired: false, who },
    { key: "clubs", title: "Four student clubs", detail: `${Math.min(clubs, 4)} of 4 have a teacher champion.`, isDone: clubs >= 4, isRequired: false, who },
    { key: "dates", title: "Exam and holiday dates", detail: `${exams} exam ${exams === 1 ? "period" : "periods"}, ${holidays} ${holidays === 1 ? "holiday" : "holidays"} added.`, isDone: exams > 0 && holidays > 0, isRequired: false, who },
    { key: "launch", title: "Launch meeting date", detail: "The first meeting with your teachers and parents.", isDone: !!school.launchOn || item(school, "launch_date_set"), isRequired: true, who },
    { key: "privacy", title: "Student privacy", detail: "Agree to keep only totals and links here.", isDone: item(school, "policy_acknowledged"), isRequired: false, who },
  ];
}

/** What FTSI does. The school sees it, but does not have to act on it. */
export function officeSteps(state: WorkspaceState, school: SchoolRecord): OfficeStep[] {
  const joined = (role: "principal" | "coordinator") => item(school, `${role}_assigned`);
  const invited = (role: "principal" | "coordinator") => state.invitations.some((i) => i.schoolId === school.id && i.role === role && i.status === "pending");
  const waiting = (role: "principal" | "coordinator") => (joined(role) ? "Joined" : invited(role) ? "Invited, waiting for them to join" : "FTSI is doing this");
  const mentor = state.users.find((u) => u.id === activeMentorId(state, school.id));
  return [
    { key: "coordinator", title: "Invite the Coordinator", detail: waiting("coordinator"), isDone: joined("coordinator") },
    { key: "principal", title: "Invite the Principal", detail: waiting("principal"), isDone: joined("principal") },
    { key: "agreement", title: "Prepare and sign the MOU", detail: item(school, "agreement_signed") ? "Signed by both sides" : "FTSI prepares it. The Principal reads and signs it.", isDone: item(school, "agreement_signed") },
    { key: "session", title: "Open the academic session", detail: school.sessionLabel ? `Session ${school.sessionLabel}` : "FTSI is doing this", isDone: !!school.sessionLabel },
    { key: "mentor", title: "Assign your FTSI Mentor", detail: item(school, "mentor_assigned") ? mentor?.fullName ?? "Assigned" : "FTSI is doing this", isDone: item(school, "mentor_assigned") },
  ];
}

/** Every compulsory item is complete, so FTSI can activate the school. */
export const isSetupReady = (school: SchoolRecord) => school.onboardingItems.every((i) => !i.isMandatory || i.status === "completed");
