import { PILLARS } from "@/lib/constants/pillars";
import type { SchoolRole } from "@/lib/constants/roles";
import { addPlainDays, formatPlainDate } from "@/lib/dates";
import { approvedPlan, schoolAudit, schoolMember } from "./selectors";
import type { ActingAs, InductionPart, OrientationRecord, SchoolRecord, WorkspaceState } from "./types";

/** One short part: a few lines to read, then "I have read this". Facts come from docs/ftsi/ftsi_context.md. */
export type InductionContent = { key: InductionPart; title: string; intro: string; points: Array<[title: string, text: string]>; note?: string };

export const INDUCTION: InductionContent[] = [
  {
    key: "welcome", title: "Welcome to FTSI",
    intro: "FTSI, the Future Tech School Initiative, is a one-year partnership between your school and Merapath. It runs from April to March.",
    points: [
      ["Your school leads", "Your school does about 70% of the work, because the change has to belong to you."],
      ["FTSI supports", "FTSI gives about 30%, through one named mentor, trainers and experts."],
      ["You can prove it", "Each activity leaves a short report, so the year ends with a clear record of what changed."],
    ],
  },
  {
    key: "pillars", title: "The six pillars",
    intro: "All the work sits in six areas. Each one has a lead at your school.",
    points: PILLARS.map((p, i) => [p.name, [
      "AI rules, certified teachers, AI lessons and student projects.",
      "A cyber safety policy, a response team, lessons for every class and a parent session.",
      "A School Innovation Council, a lab used every week and tested prototypes.",
      "Student ideas, an IPR check, mentoring and a pitch to an outside jury.",
      "Learning visits, expert talks and partners from industry and universities.",
      "Staff training, newsletters, evidence and recognition.",
    ][i]!]),
  },
  {
    key: "year", title: "How the year works",
    intro: "The year has eight stages. They can overlap, and none of them locks the next one.",
    points: [
      ["First 30 days", "Register, hold the launch meeting, complete the readiness audit, name the leads and plan the year."],
      ["May to October", "Teachers are trained. Then every class takes part in lessons and activities."],
      ["September to February", "Visits, expert talks, prototypes and startup teams."],
      ["Every quarter and in March", "A scorecard each quarter. In March the school looks at the year and sets goals for the next one."],
      ["Every activity", "Design, Plan, Implement, Record, Improve. The report is due within 3 working days."],
    ],
  },
  {
    key: "school_roles", title: "Who does what at your school",
    intro: "Find your own role first. Then see whom to ask.",
    points: [
      ["Principal", "About 1 hour a month. Approves the plan and the activities, and signs the audit and the scorecards."],
      ["FTSI Coordinator", "About 2 hours a week. Runs the year: people, calendar, activities and evidence."],
      ["Pillar Lead", "Plans and reports the activities of a pillar. One person leads at most two pillars."],
      ["Teacher", "Teaches the lessons and capsules, and files the reports."],
    ],
  },
  {
    key: "ftsi_roles", title: "What Merapath and your mentor do",
    intro: "Every activity has one of three support levels, so you always know who does the work.",
    points: [
      ["Your FTSI Mentor", "A 20-minute check-in each week, a visit each month and a review each quarter. The mentor also checks reports and evidence."],
      ["Guide", "FTSI gives the plan or template and reviews it. The school does the work."],
      ["Assist", "FTSI works beside the school. The school leads."],
      ["Deliver", "FTSI runs the training, audit or session. The school arranges the people, the room and the time."],
    ],
  },
  {
    key: "policies", title: "Rules everyone follows",
    intro: "A few rules protect your students and your school.",
    points: [
      ["Totals and links only", "Never enter a student's name, contact details, marks or photo here."],
      ["Photos stay at school", "Keep them in the school's own storage. Add a link only when parents have agreed in writing."],
      ["An online incident", "Make the student safe, save the evidence, tell the parents, and report at cybercrime.gov.in or call 1930. Never write incident details here."],
      ["Outside experts", "A staff member is present whenever an outside expert meets students, online or in person."],
      ["Student ideas", "Check IPR before an idea is shown in public. A parent or guardian must agree before any filing for a student under 18."],
    ],
  },
  {
    key: "results", title: "What we measure",
    intro: "Progress comes from records that your mentor has accepted, not from opinions.",
    points: [
      ["Readiness audit", "18 questions and a level for each pillar, in April and again in March."],
      ["Targets", "FTSI suggests them. Your school agrees its own."],
      ["Scorecard", "Seven areas each quarter, signed by the Principal and the mentor."],
      ["When a pillar falls behind", "You agree a 30-day plan with one owner, one date and one result."],
    ],
    note: "The total of the levels is FTSI's own guide, not an official rating.",
  },
];

export const partsRead = (state: WorkspaceState, schoolId: string, userId: string) =>
  new Set(state.inductionReads.filter((r) => r.schoolId === schoolId && r.userId === userId).map((r) => r.part));

/** The sessions meant for this person, and for the office everything of the school. */
export function schoolSessions(state: WorkspaceState, session: ActingAs, schoolId: string): OrientationRecord[] {
  return state.orientations.filter((o) => (!o.schoolId || o.schoolId === schoolId) && (session.schoolId !== schoolId || o.audience.includes(session.role as SchoolRole)));
}

/** Everyone a session is for, one row for each school and person. */
export function sessionPeople(state: WorkspaceState, o: OrientationRecord) {
  return state.schools
    .filter((s) => (s.status === "onboarding" || s.status === "active") && (!o.schoolId || o.schoolId === s.id))
    .flatMap((school) => state.users.filter((u) => u.memberships.some((m) => m.schoolId === school.id && m.status === "active" && o.audience.includes(m.role))).map((user) => ({ school, user })));
}

const INDIA = 5.5 * 3600_000;
/** The date and the time in India, for the form. */
export function indiaParts(iso: string) {
  const d = new Date(new Date(iso).getTime() + INDIA);
  return { on: formatPlainDate(d), at: d.toISOString().slice(11, 16) };
}
export const fromIndia = (on: string, at: string) => new Date(`${on}T${at}:00+05:30`).toISOString();

/* ------------------------------------------------- the seven onboarding steps */

export type JoiningStep = { key: string; title: string; detail: string; isDone: boolean; /** The page at the school where it happens. */ page: string };

/** From the first account to the approved year plan. It only informs. It never blocks a later step. */
export function joiningSteps(state: WorkspaceState, school: SchoolRecord): JoiningStep[] {
  const principal = schoolMember(state, school.id, "principal");
  const coordinator = schoolMember(state, school.id, "coordinator");
  const read = principal ? partsRead(state, school.id, principal.id).size : 0;
  const attended = !!principal && state.orientationSeats.some((s) => s.schoolId === school.id && s.userId === principal.id && s.attended);
  const isSigned = school.onboardingItems.some((i) => i.key === "agreement_signed" && i.status === "completed");
  const leads = new Set(school.pillarLeads.map((l) => l.pillarNumber)).size;
  const audit = schoolAudit(state, school.id, "baseline");
  return [
    { key: "account", title: "Account opened", detail: principal?.fullName ?? "Waiting for the Principal to join", isDone: !!principal, page: "" },
    { key: "mou", title: "MOU signed", detail: isSigned ? "Signed by both sides" : "Not signed yet", isDone: isSigned, page: "mou" },
    { key: "orientation", title: "Principal's orientation", detail: read === INDUCTION.length && attended ? "Done" : `Induction ${read} of ${INDUCTION.length}. Live session ${attended ? "attended" : "not attended yet"}`, isDone: read === INDUCTION.length && attended, page: "induction" },
    { key: "coordinator", title: "Coordinator named", detail: coordinator?.fullName ?? "Waiting for the Coordinator to join", isDone: !!coordinator, page: "team" },
    { key: "leads", title: "Pillar Leads named", detail: `${leads} of 6`, isDone: leads === 6, page: "team" },
    { key: "audit", title: "Readiness audit agreed", detail: audit?.status === "locked" ? "Signed by the Principal and the mentor" : audit ? "In progress" : "Not started", isDone: audit?.status === "locked", page: "audit" },
    { key: "plan", title: "Year plan approved", detail: approvedPlan(state, school.id) ? "Approved by the Principal" : "Not approved yet", isDone: !!approvedPlan(state, school.id), page: "plan" },
  ];
}

/** When the office should look at a school: it joined 30 days ago and is not through the steps. */
export const isJoiningLate = (state: WorkspaceState, school: SchoolRecord) => addPlainDays(school.registeredOn, 30) < state.today && joiningSteps(state, school).some((s) => !s.isDone);
