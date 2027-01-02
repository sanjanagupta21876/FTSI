import { addPlainDays, parsePlainDate } from "@/lib/dates";
import { YEAR_STEPS, sessionMonth } from "@/lib/workspace/plan-steps";
import { DEMO_TODAY, demoNow } from "../clock";
import { refreshTasks } from "../tasks";
import type { AuditRecord, AuditAnswerRecord, EvidenceItemRecord, PlanStepRecord, ScorecardRecord, WorkspaceState } from "@/lib/workspace/types";
import { getSuggestedPillarLevel } from "@/lib/constants/pillars";
import type { Quarter } from "@/lib/programme-year";
import { PROPOSED_WEIGHTS } from "@/features/scorecards/pillar-progress";
import { liveSnapshot } from "@/lib/workspace/selectors";
import { ACTIVITIES, BLOCKED_DATES, IMPROVEMENTS } from "./activities";
import { AUDIT_QUESTIONS, EVIDENCE_REQUIREMENTS, PILLAR_LEVELS, SETTINGS, makePlanTargets } from "@/lib/workspace/reference";
import { INDUCTION_READS, MOUS, MOU_TEMPLATES, ORIENTATIONS, ORIENTATION_SEATS } from "./onboarding";
import { REGISTRATIONS } from "./registrations";
import { SCHOOLS, USERS } from "./schools";

const MEERA = "Dr. Meera Iyer";
const ROHAN = "Rohan Joshi";

/* Answers are written per pillar: y = yes, p = partly, n = no, "-" = not answered yet. */
function audit(
  schoolId: string,
  visitOn: string,
  dueOn: string,
  pattern: [string, string, string, string, string, string],
  gaps: string[],
  surveys: [number, number, number, number, number, number] | null,
  signed?: { principal: string; mentor: string; on: string },
): AuditRecord {
  const words = { y: "yes", p: "partly", n: "no" } as const;
  const notes = {
    yes: "",
    partly: "In place for some grades only.",
    no: "Not started. Included in the year plan discussion.",
  };
  const answers: AuditAnswerRecord[] = [];
  const pillarLevels: AuditRecord["pillarLevels"] = {};
  pattern.forEach((code, i) => {
    const own = AUDIT_QUESTIONS.filter((q) => q.pillarNumber === i + 1);
    const given = own.flatMap((q, n) => {
      const answer = words[code[n] as keyof typeof words];
      return answer ? [{ questionId: q.id, answer, note: notes[answer] }] : [];
    });
    answers.push(...given);
    if (given.length === 3) {
      const level = getSuggestedPillarLevel(given.map((g) => g.answer));
      pillarLevels[i + 1] = { level, suggestedLevel: level };
    }
  });
  return {
    id: `aud-${schoolId}`,
    kind: "baseline",
    schoolId,
    status: signed ? "locked" : "draft",
    visitOn,
    dueOn,
    answers,
    pillarLevels,
    gaps,
    surveys: surveys
      ? [
          { survey: "teacher_ai", respondents: surveys[0], averageScore: surveys[1] },
          { survey: "student_ai", respondents: surveys[2], averageScore: surveys[3] },
          { survey: "student_cyber", respondents: surveys[4], averageScore: surveys[5] },
        ]
      : [],
    ...(signed
      ? {
          signedByMentorName: signed.mentor,
          signedByMentorAt: `${signed.on}T08:40:00Z`,
          signedByPrincipalName: signed.principal,
          signedByPrincipalAt: `${signed.on}T10:15:00Z`,
          lockedAt: `${signed.on}T10:15:00Z`,
        }
      : {}),
  };
}

/* Evidence rows: checklist number, date, status, optional mentor note. */
type EvidenceRow = [number: number, on: string, status?: EvidenceItemRecord["status"], note?: string];

function evidence(prefix: string, schoolId: string, mentor: string, rows: EvidenceRow[]): EvidenceItemRecord[] {
  return rows.map(([number, evidenceOn, status = "accepted", note], i) => {
    const requirement = EVIDENCE_REQUIREMENTS[number - 1]!;
    return {
      id: `ev-${prefix}-${i + 1}`,
      schoolId,
      requirementId: requirement.id,
      title: requirement.label,
      evidenceOn,
      storage: "link",
      url: `https://drive.${schoolId.replace("sch-", "")}.example/ftsi/${requirement.key}`,
      hasStudentMedia: requirement.requiresLinkForStudentMedia,
      consentConfirmed: requirement.requiresLinkForStudentMedia,
      status,
      ...(note ? { reviewNote: note } : {}),
      ...(status !== "added" ? { reviewedByName: mentor, reviewedAt: `${evidenceOn}T15:00:00Z` } : {}),
    };
  });
}

function labWeeks(schoolId: string, timetabled: number, rows: Record<string, number>) {
  return Object.entries(rows).map(([weekStartsOn, used]) => ({
    id: `lab-${schoolId}-${weekStartsOn}`,
    schoolId,
    weekStartsOn,
    timetabled,
    used,
  }));
}

/** The FTSI year as each sample school planned it: mid-month, never on a Sunday, with the pillar lead in charge. */
function planSteps(schoolId: string): PlanStepRecord[] {
  const school = SCHOOLS.find((s) => s.id === schoolId)!;
  return YEAR_STEPS.map((step): PlanStepRecord => {
    const key = { code: step.code, occurrence: step.occurrence, sectionIds: [] };
    if (schoolId === "sch-northstar" && step.pillarNumber === 4) return { ...key, status: "not_this_year", reason: "The school starts Pillar 4 next year." };
    let on = addPlainDays(sessionMonth(school, step.from), 14);
    if (parsePlainDate(on).getUTCDay() === 0) on = addPlainDays(on, 1);
    const teacherId = school.pillarLeads.find((l) => l.pillarNumber === step.pillarNumber)?.userId;
    return { ...key, status: "planned", plannedOn: on, ...(teacherId ? { teacherId } : {}) };
  });
}

/** Work that is behind in the samples, so that the lists show open and late tasks too. */
const LATE: Record<string, string[]> = {
  "sch-horizon": ["P4.4a", "P5.2c"],
  "sch-saraswati": ["P4.3a", "P4.3b", "P4.4a", "P2.5d", "P5.2a"],
  "sch-northstar": ["P5.1a", "P3.7c", "P6.2a", "P5.4a", "P2.6a", "P1.5b", "P5.2d"],
};

function addTasks(state: WorkspaceState): void {
  for (const school of state.schools) refreshTasks(state, school.id, demoNow());
  for (const task of state.tasks) {
    const late = LATE[task.schoolId];
    if (!late || task.status !== "open" || task.dueOn >= DEMO_TODAY || (late.includes(task.taskId) && task.dueOn > "2026-10-01")) continue;
    Object.assign(task, { status: "done", closedAt: `${task.dueOn}T10:00:00Z`, closedByName: state.users.find((u) => u.id === task.ownerId)?.fullName });
  }
  // Old repeats would only fill the browser's storage.
  state.tasks = state.tasks.filter((t) => t.status !== "done" || t.occurrence.length === 1 || t.dueOn >= "2026-11-15");
}

export function createInitialDemoState(): WorkspaceState {
  const state: WorkspaceState = {
    sequence: 100,
    today: DEMO_TODAY,
    session: null,
    users: structuredClone(USERS),
    schools: structuredClone(SCHOOLS),
    auditQuestions: AUDIT_QUESTIONS,
    evidenceRequirements: EVIDENCE_REQUIREMENTS,
    pillarLevelDescriptions: PILLAR_LEVELS,
    settings: structuredClone(SETTINGS),
    weights: { ...PROPOSED_WEIGHTS },
    startFigures: [
      { schoolId: "sch-horizon", values: { teacher_competency: 5, student_learning: 48, cyber_safety_awareness: 0, ai_in_teaching: 0, innovation_projects: 1, lab_utilisation: 35, industry_engagement: 1 }, savedByName: "Arjun Malhotra" },
    ],
    blockedDates: structuredClone(BLOCKED_DATES),
    activities: structuredClone(ACTIVITIES),
    mentorAssignments: [
      { id: "ma-1", schoolId: "sch-horizon", mentorId: "u-mentor-1", startsOn: "2026-04-04", endsOn: "2027-03-31", status: "active", approvedBy: "Rajeshwari Nair" },
      { id: "ma-2", schoolId: "sch-saraswati", mentorId: "u-mentor-2", startsOn: "2026-04-09", endsOn: "2027-03-31", status: "active", approvedBy: "Rajeshwari Nair" },
      { id: "ma-3", schoolId: "sch-northstar", mentorId: "u-mentor-1", startsOn: "2026-04-24", endsOn: "2027-03-31", status: "active", approvedBy: "Rajeshwari Nair", handoverNote: "Weekly check-ins required until reporting is on time." },
      { id: "ma-4", schoolId: "sch-lakeside", mentorId: "u-mentor-1", startsOn: "2026-12-01", endsOn: "2027-03-31", status: "active", approvedBy: "Rajeshwari Nair" },
      { id: "ma-5", schoolId: "sch-deccan", mentorId: "u-mentor-2", startsOn: "2026-12-28", endsOn: "2027-03-31", status: "proposed", handoverNote: "Proposed for the Hyderabad region." },
    ],
    registrations: structuredClone(REGISTRATIONS),
    mouTemplates: structuredClone(MOU_TEMPLATES),
    mous: structuredClone(MOUS),
    inductionReads: structuredClone(INDUCTION_READS),
    orientations: structuredClone(ORIENTATIONS),
    orientationSeats: structuredClone(ORIENTATION_SEATS),
    invitations: [
      { id: "inv-1", email: "priya.menon@deccan.example", fullName: "Priya Menon", role: "coordinator", schoolId: "sch-deccan", expiresAt: "2027-01-03", status: "pending", createdAt: "2026-12-27" },
      { id: "inv-2", email: "gopal.das@northstar.example", fullName: "Gopal Das", role: "pillar_lead", schoolId: "sch-northstar", expiresAt: "2027-01-01", status: "pending", createdAt: "2026-12-25" },
    ],
    planSuggestions: [],
    improvements: structuredClone(IMPROVEMENTS),
    helpMessages: [
      { id: "help-1", schoolId: "sch-horizon", activityId: "act-h-21", side: "school", authorName: USERS.find((u) => u.id === "u-h-coord")?.fullName ?? "", text: "The bus company wants a letter from FTSI. Can you send one?", at: "2026-12-24T06:30:00Z" },
    ],
    tasks: [],
    audits: [
      audit("sch-horizon", "2026-04-18", "2026-05-01", ["yyp", "yyp", "ypp", "ppn", "ypn", "ypp"],
        ["Structured mentoring and IPR checks for student ideas", "Regular, documented industry engagement", "Device availability during parallel AI lessons"],
        [28, 68.4, 385, 61.2, 392, 59.5], { principal: "Sunita Rao", mentor: MEERA, on: "2026-04-22" }),
      audit("sch-saraswati", "2026-04-25", "2026-05-06", ["ppp", "ppn", "ppn", "pnn", "ppn", "ypn"],
        ["Cyber-safety capsules for every eligible section", "Teacher certification in AI and cyber safety", "Weekly use of the lab timetable"],
        [20, 52, 182, 48.5, 188, 46], { principal: "Prakash Sharma", mentor: ROHAN, on: "2026-04-28" }),
      audit("sch-northstar", "2026-05-02", "2026-05-12", ["ppn", "ppn", "pnn", "nnn", "nnn", "pnn"],
        ["No named lead for four of the six pillars", "No industry or institution partners", "Lab not used on a weekly timetable"],
        [21, 41, 160, 39.5, 164, 37], { principal: "Deepak Bhatia", mentor: MEERA, on: "2026-05-08" }),
      audit("sch-lakeside", "2026-12-14", "2026-12-31", ["ypp", "ppn", "ypn", "pnn", "ypn", "---"],
        ["Cyber-safety policy and response team"], [19, 57, 118, 51, 121, 49]),
    ],
    annualPlans: [
      { id: "plan-h-1", schoolId: "sch-horizon", version: 1, steps: planSteps("sch-horizon"), status: "approved", goals: ["Complete both cyber-safety capsules in all 12 eligible sections.", "Keep innovation lab use above 80% and test ten student prototypes.", "Take five mentored teams to a pitch or incubation forum."], startsLaterPillars: {}, targets: makePlanTargets(), submittedAt: "2026-04-24T07:30:00Z", decidedByName: "Sunita Rao", decidedAt: "2026-04-25T11:10:00Z" },
      { id: "plan-s-2", schoolId: "sch-saraswati", version: 2, steps: planSteps("sch-saraswati"), status: "submitted", goals: ["Certify 40% of teaching staff in AI and cyber-safety foundations.", "Run innovation lab sessions for Grades 8–10 every week.", "Complete both cyber capsules in every section by February."], startsLaterPillars: { 4: "Started in Q3 after Innovation Club registration." }, targets: makePlanTargets({ p3_tested_prototypes: 6, p4_teams_mentored: 3, p4_teams_pitching: 2 }), submittedAt: "2026-12-26T09:15:00Z" },
      { id: "plan-s-1", schoolId: "sch-saraswati", version: 1, steps: planSteps("sch-saraswati"), status: "approved", goals: ["Certify 40% of teaching staff in AI and cyber-safety foundations.", "Run innovation lab sessions for Grades 8–10 every week."], startsLaterPillars: { 4: "Starts in Q3 after Innovation Club registration." }, targets: makePlanTargets({ p3_tested_prototypes: 8 }), submittedAt: "2026-05-02T09:15:00Z", decidedByName: "Prakash Sharma", decidedAt: "2026-05-04T06:00:00Z" },
      { id: "plan-n-1", schoolId: "sch-northstar", version: 1, steps: planSteps("sch-northstar"), status: "approved", goals: ["Name an active lead for every pillar.", "Deliver both cyber-safety capsules to Grades 7–10.", "Set and follow a weekly lab timetable."], startsLaterPillars: { 4: "Starts in Q3 once a pillar lead is appointed." }, targets: makePlanTargets({ p1_teachers_certified: 30, p2_students_capsules: 80, p3_tested_prototypes: 4 }), submittedAt: "2026-06-12T08:00:00Z", decidedByName: "Deepak Bhatia", decidedAt: "2026-06-15T10:00:00Z" },
    ],
    evidenceItems: [
      ...evidence("h", "sch-horizon", MEERA, [
        [1, "2026-04-20"], [2, "2026-07-15"], [3, "2026-08-10"], [5, "2026-04-28"], [6, "2026-08-07"], [7, "2026-09-05"],
        [8, "2026-10-30"], [9, "2026-06-25"], [10, "2026-10-12"], [11, "2026-06-15"], [14, "2026-09-04"],
        [15, "2026-12-11"], [17, "2026-06-10"], [18, "2026-08-21"], [21, "2026-04-30"], [22, "2026-10-05"], [24, "2026-11-28"],
        [25, "2026-04-22"], [26, "2026-04-22"],
        [12, "2026-12-04", "added"],
        [13, "2026-12-18", "returned", "Use project codes only and remove the contact column before sharing the register link."],
      ]),
      ...evidence("s", "sch-saraswati", ROHAN, [
        [1, "2026-05-10"], [5, "2026-05-12"], [6, "2026-09-18"], [9, "2026-07-20"], [11, "2026-08-01"], [17, "2026-08-28"],
        [21, "2026-05-08"], [22, "2026-10-01"], [25, "2026-04-28"], [26, "2026-04-28"], [3, "2026-10-29"],
        [2, "2026-12-15", "added"], [10, "2026-12-23", "added"],
        [7, "2026-11-30", "returned", "The record needs the session date and total parent attendance."],
      ]),
      ...evidence("n", "sch-northstar", MEERA, [
        [1, "2026-09-12"], [5, "2026-06-20"], [21, "2026-06-20"], [25, "2026-05-08"], [26, "2026-05-08"],
        [11, "2026-12-12", "added"],
        [6, "2026-08-05", "returned", "Please add the number of quiz respondents for each section."],
      ]),
    ],
    labLogs: [
      ...labWeeks("sch-horizon", 10, { "2026-06-15": 8, "2026-06-22": 9, "2026-07-20": 9, "2026-08-17": 8, "2026-09-07": 9, "2026-10-19": 9, "2026-11-23": 8, "2026-12-14": 9 }),
      ...labWeeks("sch-saraswati", 8, { "2026-06-22": 3, "2026-07-27": 5, "2026-08-24": 5, "2026-10-26": 6, "2026-12-07": 6 }),
      ...labWeeks("sch-northstar", 8, { "2026-07-20": 2, "2026-09-07": 3, "2026-10-12": 2, "2026-12-07": 2 }),
    ],
    checkIns: [
      { id: "ci-1", schoolId: "sch-horizon", mentorId: "u-mentor-1", heldOn: "2026-12-23", done: "Maths error-analysis workshop delivered and reported. Lab use remains above 80%.", due: "Grade 11 cyber capsule report and correction of the idea register.", blocked: "Two sensor kits are awaiting replacement.", nextStep: "Principal to decide the January prototype sprint." },
      { id: "ci-2", schoolId: "sch-saraswati", mentorId: "u-mentor-2", heldOn: "2026-12-22", done: "Rainwater model session delivered. Plan revision prepared.", due: "Idea sheet workshop report.", blocked: "Coordinator is covering examination duties this week.", nextStep: "Principal to review plan version 2 before the new term." },
      { id: "ci-3", schoolId: "sch-northstar", mentorId: "u-mentor-1", heldOn: "2026-12-16", done: "Grade 10 capsule delivered.", due: "Three activity reports, the oldest from October.", blocked: "Only two of six pillar leads are in place.", nextStep: "Principal to name the missing leads and clear overdue reports in the first week of January." },
      { id: "ci-4", schoolId: "sch-horizon", mentorId: "u-mentor-1", heldOn: "2026-12-16", done: "IPR clinic and sensor field test accepted.", due: "Prototype evidence link.", blocked: "None reported.", nextStep: "Complete Grade 11 capsule before the break." },
    ],
    visits: [
      { id: "vis-h-12", schoolId: "sch-horizon", mentorId: "u-mentor-1", month: "2026-12-01", plannedOn: "2026-12-18", heldOn: "2026-12-18", observation: "AI and cyber-safety practice is consistent across grades. The next focus is preparing startup teams for an external panel.", status: "closed", principalAgreedByName: "Sunita Rao", principalAgreedAt: "2026-12-19T11:30:00Z", pillarNotes: [
        { pillarNumber: 1, plannedCount: 1, doneCount: 1, mainResult: "Lesson plans are shared across departments.", helpNeeded: "" },
        { pillarNumber: 3, plannedCount: 1, doneCount: 1, mainResult: "Field test completed at three water points.", helpNeeded: "Replacement sensor kits." },
        { pillarNumber: 4, plannedCount: 1, doneCount: 1, mainResult: "Four teams completed an originality check.", helpNeeded: "An external pitch mentor." },
      ] },
      { id: "vis-n-12", schoolId: "sch-northstar", mentorId: "u-mentor-1", month: "2026-12-01", plannedOn: "2026-12-11", heldOn: "2026-12-11", observation: "Activities are taking place but reports are late, so progress is not visible. Four pillars have no named lead.", status: "held", pillarNotes: [
        { pillarNumber: 2, plannedCount: 2, doneCount: 2, mainResult: "Grades 9 and 10 completed the first capsule.", helpNeeded: "Help compiling quiz totals." },
        { pillarNumber: 5, plannedCount: 1, doneCount: 0, mainResult: "The planned talk was cancelled.", helpNeeded: "Introduction to a local partner." },
      ] },
      { id: "vis-s-12", schoolId: "sch-saraswati", mentorId: "u-mentor-2", month: "2026-12-01", plannedOn: "2026-12-09", heldOn: "2026-12-09", observation: "Steady delivery in AI and cyber safety. Lab use has improved since September.", status: "closed", principalAgreedByName: "Prakash Sharma", principalAgreedAt: "2026-12-10T09:00:00Z", pillarNotes: [
        { pillarNumber: 3, plannedCount: 1, doneCount: 1, mainResult: "Six of eight timetabled lab periods are used.", helpNeeded: "" },
      ] },
      { id: "vis-l-1", schoolId: "sch-lakeside", mentorId: "u-mentor-1", month: "2026-12-01", plannedOn: "2026-12-30", observation: "", status: "planned", pillarNotes: [] },
    ],
    actions: [
      { id: "ac-1", schoolId: "sch-horizon", sourceType: "visit", pillarNumber: 3, title: "Replace two faulty sensor kits in the Innovation Lab", ownerId: "u-h-coord", dueOn: "2027-01-08", status: "open" },
      { id: "ac-2", schoolId: "sch-horizon", sourceType: "check_in", pillarNumber: 2, title: "Compile Grade 11 capsule quiz totals", ownerId: "u-h-teacher", dueOn: "2027-01-05", status: "open" },
      { id: "ac-3", schoolId: "sch-horizon", sourceType: "audit", pillarNumber: 1, title: "Publish the AI use policy to all staff", ownerId: "u-h-lead", dueOn: "2026-04-30", status: "done", completedAt: "2026-04-28T10:00:00Z" },
      { id: "ac-4", schoolId: "sch-saraswati", sourceType: "check_in", pillarNumber: 4, title: "File the idea sheet workshop report", ownerId: "u-s-lead", dueOn: "2026-12-30", status: "open" },
      { id: "ac-5", schoolId: "sch-northstar", sourceType: "visit", pillarNumber: 6, title: "Name leads for Pillars 3, 4, 5 and 6", ownerId: "u-n-principal", dueOn: "2026-12-22", status: "open" },
      { id: "ac-6", schoolId: "sch-northstar", sourceType: "check_in", pillarNumber: 2, title: "Submit overdue cyber capsule reports for Grades 9 and 10", ownerId: "u-n-teacher", dueOn: "2026-12-24", status: "open" },
      { id: "ac-7", schoolId: "sch-northstar", sourceType: "scorecard", pillarNumber: 5, title: "Agree one local industry partner for Q4", ownerId: "u-n-coord", dueOn: "2027-01-15", status: "open" },
    ],
    recoveryPlans: [
      { id: "rp-1", schoolId: "sch-northstar", pillarNumber: 2, quarter: "q3", cause: "Two capsule reports are more than five working days late and coverage is below target.", ownerId: "u-n-coord", startsOn: "2026-12-16", dueOn: "2027-01-14", expectedResult: "All first-capsule reports accepted and second capsule dates agreed." , status: "open" },
      { id: "rp-2", schoolId: "sch-saraswati", pillarNumber: 4, quarter: "q3", cause: "Startup activities began a quarter later than planned.", ownerId: "u-s-lead", startsOn: "2026-12-10", dueOn: "2027-01-08", expectedResult: "Ten idea sheets reviewed and three teams selected for mentoring.", status: "open" },
    ],
    indicators: [
      { schoolId: "sch-horizon", quarter: "q1", certifiedTeachers: 4, testedPrototypes: 0, confirmedByName: "Arjun Malhotra" },
      { schoolId: "sch-horizon", quarter: "q2", certifiedTeachers: 8, testedPrototypes: 4, confirmedByName: "Arjun Malhotra" },
      { schoolId: "sch-horizon", quarter: "q3", certifiedTeachers: 12, testedPrototypes: 7, confirmedByName: "Arjun Malhotra" },
      { schoolId: "sch-saraswati", quarter: "q1", certifiedTeachers: 1, testedPrototypes: 0, confirmedByName: "Neha Chatterjee" },
      { schoolId: "sch-saraswati", quarter: "q2", certifiedTeachers: 4, testedPrototypes: 1, confirmedByName: "Neha Chatterjee" },
      { schoolId: "sch-saraswati", quarter: "q3", certifiedTeachers: 6, testedPrototypes: 3, confirmedByName: "Neha Chatterjee" },
      { schoolId: "sch-northstar", quarter: "q1", certifiedTeachers: 0, testedPrototypes: 0, confirmedByName: "Lakshmi Prasad" },
      { schoolId: "sch-northstar", quarter: "q2", certifiedTeachers: 2, testedPrototypes: 0, confirmedByName: "Lakshmi Prasad" },
      { schoolId: "sch-northstar", quarter: "q3", certifiedTeachers: 4, testedPrototypes: 0, confirmedByName: "Lakshmi Prasad" },
    ],
    scorecards: [],
    notifications: [
      { id: "nt-1", userId: "u-director", title: "Saraswati Vidya Mandir Q2 scorecard is signed and ready for release", event: "scorecard_ready", path: "/admin/scorecards", priority: "high", readAt: null, createdAt: "2026-12-23T14:45:00Z" },
      { id: "nt-2", userId: "u-director", title: "Mentor assignment proposed for Deccan Valley Academy", event: "mentor_proposed", path: "/admin/mentors", priority: "normal", readAt: null, createdAt: "2026-12-26T10:10:00Z" },
      { id: "nt-3", userId: "u-s-principal", title: "Year plan version 2 is waiting for your decision", event: "plan_submitted", path: "/school/sch-saraswati/approvals", priority: "high", readAt: null, createdAt: "2026-12-26T09:15:00Z" },
      { id: "nt-4", userId: "u-mentor-1", title: "Report submitted: AI-Assisted Maths Error Analysis Workshop", event: "report_submitted", path: "/mentor/reviews", priority: "normal", readAt: null, createdAt: "2026-12-22T11:20:00Z" },
      { id: "nt-5", userId: "u-h-coord", title: "Evidence returned: Student idea register", event: "evidence_returned", path: "/school/sch-horizon/evidence", priority: "high", readAt: null, createdAt: "2026-12-18T15:00:00Z" },
      { id: "nt-6", userId: "u-h-principal", title: "Activity waiting for your decision: Improvement Sprint", event: "activity_submitted", path: "/school/sch-horizon/approvals", priority: "normal", readAt: null, createdAt: "2026-12-23T08:30:00Z" },
      { id: "nt-7", userId: "u-ops", title: "Deccan Valley Academy has three mandatory setup items open", event: "onboarding_pending", path: "/admin/schools/sch-deccan", priority: "high", readAt: null, createdAt: "2026-12-26T07:00:00Z" },
      { id: "nt-8", userId: "u-admin", title: "Two staff invitations are still pending", event: "invitation_pending", path: "/admin/users", priority: "normal", readAt: null, createdAt: "2026-12-27T07:00:00Z" },
      { id: "nt-9", userId: "u-n-principal", title: "Q2 scorecard is waiting for your signature", event: "scorecard_ready", path: "/school/sch-northstar/scorecards/q2", priority: "high", readAt: null, createdAt: "2026-12-14T07:00:00Z" },
    ],
    auditLog: [
      { id: "log-1", at: "2026-12-27T06:30:00Z", actorName: "Ananya Kulkarni", schoolId: "sch-deccan", action: "invitation.created", entity: "invitations", summary: "Coordinator invitation created for Priya Menon." },
      { id: "log-2", at: "2026-12-26T10:10:00Z", actorName: "Vikram Deshmukh", schoolId: "sch-deccan", action: "mentor.proposed", entity: "mentor_assignments", summary: "Rohan Joshi proposed as mentor." },
      { id: "log-3", at: "2026-12-26T09:15:00Z", actorName: "Neha Chatterjee", schoolId: "sch-saraswati", action: "plan.submitted", entity: "annual_plans", summary: "Year plan version 2 submitted." },
      { id: "log-4", at: "2026-12-23T14:40:00Z", actorName: ROHAN, schoolId: "sch-saraswati", action: "scorecard.signed", entity: "scorecards", summary: "Q2 scorecard signed by the mentor." },
      { id: "log-5", at: "2026-12-22T11:20:00Z", actorName: "Kavita Menon", schoolId: "sch-horizon", action: "report.submitted", entity: "activity_reports", summary: "Report submitted for AI-Assisted Maths Error Analysis Workshop." },
      { id: "log-6", at: "2026-12-19T11:30:00Z", actorName: "Sunita Rao", schoolId: "sch-horizon", action: "visit.agreed", entity: "visits", summary: "December visit notes agreed." },
      { id: "log-7", at: "2026-12-04T09:00:00Z", actorName: "Vikram Deshmukh", schoolId: "sch-lakeside", action: "school.activated", entity: "schools", summary: "Lakeside Model School activated." },
      { id: "log-8", at: "2026-10-12T09:00:00Z", actorName: "Rajeshwari Nair", schoolId: "sch-horizon", action: "scorecard.released", entity: "scorecards", summary: "Q2 scorecard version 1 released." },
      { id: "log-9", at: "2026-04-22T10:15:00Z", actorName: "Sunita Rao", schoolId: "sch-horizon", action: "audit.locked", entity: "audits", summary: "Readiness baseline signed and locked." },
    ],
  };

  /* Released scorecards are frozen from the same accepted records they would have used at the time. */
  const scorecard = (
    schoolId: string,
    period: Quarter,
    status: ScorecardRecord["status"],
    people: { coordinator: string; principal: string; mentor: string },
    dates: { prepared?: string; signed?: string; released?: string },
    /** Improved, behind, help needed, next step. */
    answers: [string, string, string, string] | null,
  ): ScorecardRecord => {
    return {
      id: `sc-${schoolId}-${period}-1`,
      schoolId,
      period,
      version: 1,
      status,
      answers: answers ? { q1: answers[0], q2: answers[1], q3: answers[3], q4: answers[2] } : {},
      ...(dates.prepared
        ? {
            preparedByName: people.coordinator,
            snapshot: { ...liveSnapshot(state, schoolId, period), capturedAt: `${dates.prepared}T08:00:00Z` },
          }
        : {}),
      ...(dates.signed
        ? {
            principalSignedByName: people.principal,
            principalSignedAt: `${dates.signed}T10:15:00Z`,
            mentorSignedByName: people.mentor,
            mentorSignedAt: `${dates.signed}T14:40:00Z`,
          }
        : {}),
      ...(dates.released ? { releasedByName: "Rajeshwari Nair", releasedAt: `${dates.released}T09:00:00Z` } : {}),
    };
  };

  const horizon = { coordinator: "Arjun Malhotra", principal: "Sunita Rao", mentor: MEERA };
  const saraswati = { coordinator: "Neha Chatterjee", principal: "Prakash Sharma", mentor: ROHAN };
  const northstar = { coordinator: "Lakshmi Prasad", principal: "Deepak Bhatia", mentor: MEERA };
  state.scorecards = [
    scorecard("sch-horizon", "q1", "released", horizon, { prepared: "2026-07-03", signed: "2026-07-07", released: "2026-07-10" },
      ["Students now check AI answers before using them.", "Startup and IPR has not started; it is planned for Q2.", "An introduction to a clean-technology partner.", "Protect the weekly innovation lab slot."]),
    scorecard("sch-horizon", "q2", "released", horizon, { prepared: "2026-10-05", signed: "2026-10-08", released: "2026-10-12" },
      ["Cyber-safety quiz averages rose from 60% to 74%.", "Startup and IPR needs originality checks for each team.", "A sample IPR review checklist.", "Run an IPR clinic before the winter break."]),
    scorecard("sch-horizon", "q3", "draft", horizon, {}, null),
    scorecard("sch-saraswati", "q1", "released", saraswati, { prepared: "2026-07-06", signed: "2026-07-10", released: "2026-07-14" },
      ["Staff understand the six pillars.", "Cyber safety started after the summer vacation.", "A capsule demonstration.", "Deliver the first capsule in July."]),
    scorecard("sch-saraswati", "q2", "signed", saraswati, { prepared: "2026-12-18", signed: "2026-12-23" },
      ["All but one section completed the first capsule.", "Startup and IPR is waiting for club registration.", "Idea sheet templates in Hindi.", "Keep the weekly lab slot throughout Q3."]),
    scorecard("sch-northstar", "q1", "released", northstar, { prepared: "2026-07-10", signed: "2026-07-16", released: "2026-07-20" },
      ["Two pillar leads are in place.", "Four pillars have no named lead.", "Help finding local partners.", "Name the remaining pillar leads."]),
    scorecard("sch-northstar", "q2", "ready", northstar, { prepared: "2026-12-14" }, null),
  ];
  addTasks(state);
  return state;
}
