import { addWorkingDays } from "@/lib/dates";
import type { ActivityRecord, BlockedDateRecord, ClassSectionRecord, ImprovementRecord } from "@/lib/workspace/types";
import { ACTIVITY_CHECKS } from "@/lib/workspace/reference";
import { SCHOOLS, USERS } from "./schools";

export const BLOCKED_DATES: BlockedDateRecord[] = [
  { id: "bd-1", schoolId: "sch-horizon", startsOn: "2026-05-11", endsOn: "2026-06-13", kind: "holiday", label: "Summer vacation" },
  { id: "bd-2", schoolId: "sch-horizon", startsOn: "2026-09-14", endsOn: "2026-09-25", kind: "exam", label: "Mid-term examinations" },
  { id: "bd-3", schoolId: "sch-horizon", startsOn: "2026-11-06", endsOn: "2026-11-14", kind: "holiday", label: "Diwali break" },
  { id: "bd-4", schoolId: "sch-horizon", startsOn: "2026-12-24", endsOn: "2027-01-01", kind: "holiday", label: "Winter break" },
  { id: "bd-5", schoolId: "sch-horizon", startsOn: "2027-03-01", endsOn: "2027-03-15", kind: "exam", label: "Annual examinations" },
  { id: "bd-6", schoolId: "sch-saraswati", startsOn: "2026-05-16", endsOn: "2026-06-20", kind: "holiday", label: "Summer vacation" },
  { id: "bd-7", schoolId: "sch-saraswati", startsOn: "2026-10-05", endsOn: "2026-10-12", kind: "exam", label: "Unit Test II" },
  { id: "bd-8", schoolId: "sch-saraswati", startsOn: "2026-11-06", endsOn: "2026-11-14", kind: "holiday", label: "Diwali break" },
  { id: "bd-9", schoolId: "sch-northstar", startsOn: "2026-10-16", endsOn: "2026-10-24", kind: "holiday", label: "Dasara break" },
  { id: "bd-10", schoolId: "sch-northstar", startsOn: "2027-02-22", endsOn: "2027-03-06", kind: "practical", label: "Practical examinations" },
];

type Row = {
  type: ActivityRecord["type"];
  title: string;
  objective: string;
  expected: string;
  on: string;
  teacher: string;
  sections: string[];
  capsule?: 1 | 2;
  venue?: string;
  support?: ActivityRecord["supportLevel"];
  status: ActivityRecord["status"];
  /** Attendance rate applied to the class-section totals. */
  rate?: number;
  staff?: number;
  guests?: number;
  quiz?: number;
  outcome?: string;
  learnt?: string;
  change?: string;
  rating?: number;
  returned?: string;
  cancelled?: string;
  updates?: Array<[on: string, text: string]>;
};

const PILLAR_OF: Record<ActivityRecord["type"], number> = {
  ai_lesson: 1, cyber_capsule: 2, lab_session: 3, pitch_workshop: 4, visit: 5, expert_talk: 5, mentor_session: 5, teacher_training: 6, pillar_work: 1,
};

const nameOf = (id: string) => USERS.find((u) => u.id === id)?.fullName ?? "";
const shift = (date: string, days: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

function build(prefix: string, schoolId: string, principal: string, mentor: string, rows: Row[]): ActivityRecord[] {
  const school = SCHOOLS.find((s) => s.id === schoolId)!;
  const holidays = BLOCKED_DATES.filter((b) => b.schoolId === schoolId && b.kind === "holiday");
  const total = (names: string[], key: "girlsCount" | "boysCount") =>
    school.classSections
      .filter((c: ClassSectionRecord) => names.includes(`${c.grade}${c.section}`))
      .reduce((sum, c) => sum + c[key], 0);

  return rows.map((row, i) => {
    const id = `act-${prefix}-${i + 1}`;
    const decided = !["draft", "submitted"].includes(row.status);
    const approvedOn = shift(row.on, -6);
    const reported = row.status === "accepted" || row.status === "report_submitted" || !!row.returned;
    const reportStatus = row.returned ? "returned" : row.status === "accepted" ? "accepted" : "submitted";
    const respondents = Math.round((total(row.sections, "girlsCount") + total(row.sections, "boysCount")) * (row.rate ?? 0.93));
    return {
      id,
      schoolId,
      pillarNumber: PILLAR_OF[row.type],
      linkedPillars: [],
      type: row.type,
      title: row.title,
      objective: row.objective,
      expectedOutcome: row.expected,
      plannedOn: row.on,
      startTime: "10:00",
      venue: row.venue ?? "School campus",
      teacherId: row.teacher,
      supportLevel: row.support ?? "guide",
      ...(row.capsule ? { capsule: row.capsule } : {}),
      sectionsCovered: row.sections,
      status: row.status,
      checks: ACTIVITY_CHECKS.map((c) => ({ ...c, isDone: c.key === "approval" ? decided : row.status !== "draft" })),
      ...(decided ? { approvedByName: nameOf(principal), approvedAt: `${approvedOn}T09:00:00Z` } : {}),
      ...(row.cancelled ? { cancelReason: row.cancelled } : {}),
      updates: (row.updates ?? []).map(([on, text], n) => ({ id: `${id}-u${n + 1}`, at: `${on}T10:30:00Z`, byName: nameOf(row.teacher), text })),
      ...(reported
        ? {
            report: {
              id: `rep-${prefix}-${i + 1}`,
              activityId: id,
              conductedOn: row.on,
              girls: Math.round(total(row.sections, "girlsCount") * (row.rate ?? 0.93)),
              boys: Math.round(total(row.sections, "boysCount") * (row.rate ?? 0.93)),
              teachers: row.staff ?? 2,
              guests: row.guests ?? 0,
              outcomeText: row.outcome ?? "",
              whatStudentsLearnt: row.learnt ?? "",
              whatToChange: row.change ?? "",
              rating: row.rating ?? 4,
              ...(row.quiz !== undefined ? { quizAverage: row.quiz, quizRespondents: respondents } : {}),
              photoLinks: [],
              dueOn: addWorkingDays(row.on, 3, holidays),
              submittedAt: `${shift(row.on, 1)}T11:20:00Z`,
              status: reportStatus,
              ...(reportStatus !== "submitted" ? { reviewedByName: nameOf(mentor), reviewedAt: `${shift(row.on, 3)}T14:00:00Z` } : {}),
              ...(row.returned ? { reviewNote: row.returned } : {}),
            },
          }
        : {}),
    } satisfies ActivityRecord;
  });
}

const HORIZON: Row[] = [
  { type: "teacher_training", title: "Teacher Orientation: Responsible AI in the Classroom", objective: "Give all subject leads a common approach to planning and checking AI-supported lessons.", expected: "Every department agrees one AI-supported lesson for Term 1.", on: "2026-04-28", teacher: "u-h-coord", sections: [], staff: 26, status: "accepted", support: "deliver", rating: 5, outcome: "All departments drafted one AI-supported lesson and agreed the classroom rules.", learnt: "Staff can explain when AI output must be checked against a source.", change: "Run a shorter follow-up for new joiners." },
  { type: "ai_lesson", title: "Responsible Prompting and Fact-Checking Lab", objective: "Students compare AI-generated answers with library sources and record error patterns.", expected: "Each group identifies at least three unsupported claims.", on: "2026-05-05", teacher: "u-h-lead", sections: ["6A", "6B"], venue: "Smart Lab 1", status: "accepted", rating: 5, outcome: "Both sections completed the source-checking worksheet and identified recurring errors.", learnt: "Check facts against a primary source and never enter personal details into AI tools.", change: "Add ten minutes for groups to compare findings." },
  { type: "cyber_capsule", capsule: 1, title: "Cyber Capsule 1: Digital Hygiene (Grades 6–8)", objective: "Build password hygiene, phishing recognition and clear reporting habits.", expected: "Average quiz score of 60% or higher.", on: "2026-05-07", teacher: "u-h-teacher", sections: ["6A", "6B", "7A", "7B", "8A", "8B"], venue: "Audio-visual hall", support: "assist", status: "accepted", quiz: 60, staff: 6, outcome: "Six sections completed the phishing drill and quiz.", learnt: "How to recognise a suspicious link and whom to tell.", change: "Provide a printed summary for parents." },
  { type: "expert_talk", title: "Founder Talk: Turning School Projects into Impact", objective: "Introduce problem validation and ethical use of ideas with an invited founder.", expected: "Three student teams register for follow-up mentoring.", on: "2026-06-17", teacher: "u-h-coord", sections: ["8A", "9A", "10A"], venue: "Main auditorium", status: "accepted", rating: 5, staff: 5, guests: 1, outcome: "Strong question session; three teams registered for mentoring.", learnt: "Speak to users before building a prototype.", change: "Reserve 15 more minutes for questions." },
  { type: "lab_session", title: "Innovation Council Launch and Design Sprint", objective: "Form the School Innovation Council and practise the design cycle on a campus problem.", expected: "Council roles agreed and four problem statements selected.", on: "2026-06-24", teacher: "u-h-lead", sections: ["9A", "9B"], venue: "Innovation Lab", status: "accepted", rating: 4, outcome: "Council formed and four campus problems shortlisted.", learnt: "A clear problem statement comes before a solution.", change: "Share the problem canvas a day earlier." },
  { type: "cyber_capsule", capsule: 1, title: "Cyber Capsule 1: Digital Hygiene (Grades 9–11)", objective: "Extend digital hygiene to senior grades with account-recovery scenarios.", expected: "Average quiz score of 65% or higher.", on: "2026-07-09", teacher: "u-h-teacher", sections: ["9A", "9B", "10A", "10B", "11A", "11B"], venue: "Audio-visual hall", status: "accepted", quiz: 68, staff: 6, outcome: "All senior sections completed the capsule.", learnt: "Two-step verification and safe account recovery.", change: "Use shorter scenarios for Grade 11." },
  { type: "ai_lesson", title: "AI for Science Data: Reading Patterns Critically", objective: "Students use an AI tool to summarise lab data and then test the summary by hand.", expected: "Groups can explain one wrong and one correct AI inference.", on: "2026-07-22", teacher: "u-h-lead", sections: ["8A", "8B"], venue: "Smart Lab 2", status: "accepted", outcome: "Groups corrected AI summaries of a pendulum experiment.", learnt: "A confident summary can still be wrong.", change: "Prepare a second dataset for early finishers." },
  { type: "cyber_capsule", capsule: 2, title: "Cyber Capsule 2: Online Threats (Grades 6–8)", objective: "Practise responding to social engineering and unsafe contact.", expected: "Average quiz score of 70% or higher.", on: "2026-08-06", teacher: "u-h-teacher", sections: ["6A", "6B", "7A", "7B", "8A", "8B"], venue: "Audio-visual hall", status: "accepted", quiz: 74, staff: 6, rating: 5, outcome: "Six sections completed the second capsule with improved scores.", learnt: "Pause, check and report before responding.", change: "Invite parents to the closing segment." },
  { type: "visit", title: "Robotics and Clean Technology Lab Visit", objective: "Show Innovation Council members a real prototyping workflow and engineering roles.", expected: "Every participant completes a reflection sheet held at school.", on: "2026-08-20", teacher: "u-h-coord", sections: ["9A", "10A"], venue: "Partner campus", support: "deliver", status: "accepted", rate: 0.75, staff: 4, guests: 2, rating: 5, outcome: "Students observed sensor testing and completed reflections held at school.", learnt: "Prototypes improve through repeated testing.", change: "Share questions two days before the visit." },
  { type: "pitch_workshop", title: "From Idea to One-Page Business Model", objective: "Help mentored teams describe the user, problem and value of their idea.", expected: "Four teams complete a one-page model.", on: "2026-09-03", teacher: "u-h-lead-2", sections: ["10A", "10B"], status: "accepted", rate: 0.6, outcome: "Four teams completed a one-page model and one revised its user group.", learnt: "Customers and users can be different people.", change: "Bring sample models from other schools." },
  { type: "lab_session", title: "Water Quality Sensor Prototype: Build", objective: "Build and calibrate a low-cost turbidity sensor.", expected: "Three working prototypes with calibration notes.", on: "2026-09-10", teacher: "u-h-lead", sections: ["9A", "10A"], venue: "Innovation Lab", support: "assist", status: "accepted", rate: 0.7, outcome: "Three sensors built; one needs a replacement part.", learnt: "Calibration matters as much as construction.", change: "Order spare sensors before the next sprint." },
  { type: "cyber_capsule", capsule: 2, title: "Cyber Capsule 2: Online Threats (Grades 9–10)", objective: "Practise responding to impersonation and unsafe requests.", expected: "Average quiz score of 75% or higher.", on: "2026-10-08", teacher: "u-h-teacher", sections: ["9A", "9B", "10A", "10B"], venue: "Seminar Room B", status: "accepted", quiz: 81, staff: 4, rating: 5, outcome: "Four sections completed the capsule with the highest average so far.", learnt: "How to verify a person's identity online.", change: "Schedule Grade 11 before the winter break." },
  { type: "ai_lesson", title: "AI in Language Class: Comparing Drafts", objective: "Students critique an AI-written paragraph and improve it in their own voice.", expected: "Each student submits a marked-up comparison to the class teacher.", on: "2026-10-21", teacher: "u-h-lead", sections: ["7A", "7B"], status: "accepted", outcome: "Both sections produced improved paragraphs with reasons for each change.", learnt: "Good writing needs a purpose and a reader.", change: "Use a regional-language example next time." },
  { type: "mentor_session", title: "Engineering Careers Mentor Circle", objective: "Connect senior students with practising engineers in small groups.", expected: "Each group records two next steps.", on: "2026-11-19", teacher: "u-h-coord", sections: ["10B", "11A"], status: "accepted", rate: 0.8, staff: 3, guests: 4, outcome: "Four mentors met eight groups; next steps recorded at school.", learnt: "Different routes lead into engineering.", change: "Add a mentor from design." },
  { type: "teacher_training", title: "Evidence and Reporting Clinic", objective: "Help staff file complete reports and evidence links within three working days.", expected: "All open reports closed by the end of the session.", on: "2026-11-25", teacher: "u-h-coord", sections: [], staff: 22, status: "accepted", outcome: "All reports open on the day were filed during the clinic.", learnt: "Staff can link evidence without uploading student media.", change: "Repeat once every quarter." },
  { type: "lab_session", title: "Water Quality Sensor Prototype: Field Test", objective: "Test calibrated sensors at three campus water points and log readings.", expected: "A comparison table for three water points.", on: "2026-12-03", teacher: "u-h-lead", sections: ["9A", "10A"], venue: "Innovation Lab", status: "accepted", rate: 0.72, rating: 5, outcome: "Readings logged at three points and compared with a reference kit.", learnt: "Repeat readings before drawing a conclusion.", change: "Replace two faulty sensor kits." },
  { type: "pitch_workshop", title: "IPR Basics and Originality Check Clinic", objective: "Teach teams to search for similar ideas and record an originality check.", expected: "Four teams complete an originality check sheet.", on: "2026-12-10", teacher: "u-h-lead-2", sections: ["10A", "11A"], status: "accepted", rate: 0.55, outcome: "Four teams completed the originality check sheet.", learnt: "An idea can be useful even when a similar one exists.", change: "Invite an IPR professional in January." },
  { type: "ai_lesson", title: "AI-Assisted Maths Error Analysis Workshop", objective: "Grade 9 students find and correct mistakes in AI-generated worked solutions.", expected: "Each group explains two algebraic errors.", on: "2026-12-21", teacher: "u-h-lead", sections: ["9A", "9B"], venue: "Smart Lab 2", status: "report_submitted", outcome: "Students identified incorrect algebraic steps in sample solutions and wrote corrections.", learnt: "Checking each step is safer than trusting the final answer.", change: "Pair slower readers with a peer reviewer.", updates: [["2026-12-18", "Worksheets printed and Smart Lab 2 reserved for both sections."]] },
  { type: "cyber_capsule", capsule: 2, title: "Cyber Capsule 2: Online Threats (Grade 11)", objective: "Complete capsule coverage for the two Grade 11 sections.", expected: "All 12 eligible sections complete both capsules.", on: "2026-12-22", teacher: "u-h-teacher", sections: ["11A", "11B"], venue: "Seminar Room B", status: "report_due", updates: [["2026-12-22", "Session delivered to both sections. Quiz totals are being compiled."]] },
  { type: "lab_session", title: "Water Quality Sensor Prototype: Improvement Sprint", objective: "Use field-test results to improve casing and calibration.", expected: "Two improved prototypes ready for the January showcase.", on: "2027-01-06", teacher: "u-h-lead", sections: ["9A", "10A"], venue: "Innovation Lab", support: "assist", status: "submitted" },
  { type: "visit", title: "University Incubation Centre Visit", objective: "Show mentored teams how early ideas are supported in an incubator.", expected: "Each team records one question answered by an incubator mentor.", on: "2027-01-21", teacher: "u-h-coord", sections: ["10A", "11A"], venue: "Partner campus", status: "approved" },
  { type: "pitch_workshop", title: "Pitch Day Rehearsal", objective: "Prepare teams to present to an external panel in February.", expected: "Three teams deliver a five-minute pitch.", on: "2027-02-04", teacher: "u-h-lead-2", sections: ["10A", "11A"], status: "draft" },
];

const SARASWATI: Row[] = [
  { type: "teacher_training", title: "FTSI Orientation for Teaching Staff", objective: "Introduce the six pillars, roles and the reporting cycle.", expected: "Every department names one FTSI contact.", on: "2026-05-06", teacher: "u-s-coord", sections: [], staff: 20, support: "deliver", status: "accepted", outcome: "Department contacts agreed and the first-quarter activities listed.", learnt: "Staff can describe the six pillars and the reporting cycle.", change: "Share the calendar in Hindi as well." },
  { type: "ai_lesson", title: "What AI Can and Cannot Do", objective: "Help Grade 8 students separate realistic uses of AI from common myths.", expected: "Students sort ten claims correctly in groups.", on: "2026-06-24", teacher: "u-s-lead", sections: ["8A", "8B"], status: "accepted", outcome: "Both sections completed the myth-sorting activity.", learnt: "AI tools can be helpful and still be wrong.", change: "Use local examples." },
  { type: "cyber_capsule", capsule: 1, title: "Cyber Capsule 1: Digital Hygiene (Grades 6–8)", objective: "Build password hygiene and reporting habits.", expected: "Average quiz score of 55% or higher.", on: "2026-07-08", teacher: "u-s-teacher", sections: ["6A", "7A", "8A"], support: "assist", status: "accepted", quiz: 52, staff: 3, outcome: "Three sections completed the capsule.", learnt: "How to build a strong passphrase.", change: "Allow more time for the quiz." },
  { type: "lab_session", title: "Simple Machines Build Session", objective: "Use the lab timetable for a structured build-and-test task.", expected: "Each group tests one working model.", on: "2026-07-29", teacher: "u-s-lead", sections: ["8A"], venue: "Science Lab", status: "accepted", outcome: "Six working models tested and compared.", learnt: "Small design changes affect performance.", change: "Fix the weekly lab slot." },
  { type: "expert_talk", title: "Careers in Digital Technology", objective: "Bring a local technology professional to meet senior students.", expected: "Students record two career questions.", on: "2026-08-27", teacher: "u-s-coord", sections: ["9A", "10A"], guests: 1, status: "accepted", outcome: "Questions on courses and entry routes answered.", learnt: "Technology careers need communication skills.", change: "Invite an alumna next time." },
  { type: "cyber_capsule", capsule: 1, title: "Cyber Capsule 1: Digital Hygiene (Grades 9–10)", objective: "Extend digital hygiene to senior grades.", expected: "Average quiz score of 60% or higher.", on: "2026-09-16", teacher: "u-s-teacher", sections: ["9A", "10A"], status: "accepted", quiz: 58, outcome: "Both senior sections completed the capsule.", learnt: "How to spot a phishing message.", change: "Add examples of payment fraud." },
  { type: "ai_lesson", title: "Checking AI Answers in Social Science", objective: "Students verify AI-written facts using the textbook and one other source.", expected: "Each group corrects at least two facts.", on: "2026-10-28", teacher: "u-s-lead", sections: ["9A"], status: "accepted", outcome: "Groups corrected dates and place names in sample answers.", learnt: "Use two sources to confirm a fact.", change: "Provide atlases." },
  { type: "cyber_capsule", capsule: 2, title: "Cyber Capsule 2: Online Threats (Grades 6–7)", objective: "Practise safe responses to unknown contacts and links.", expected: "Average quiz score of 60% or higher.", on: "2026-11-18", teacher: "u-s-teacher", sections: ["6A", "7A"], status: "accepted", quiz: 63, outcome: "Two sections completed both capsules.", learnt: "Report first, reply never.", change: "Complete Grades 8–10 in January." },
  { type: "lab_session", title: "Rainwater Harvesting Model Build", objective: "Design and test a small rainwater collection model.", expected: "Two tested models with measurements.", on: "2026-12-22", teacher: "u-s-lead", sections: ["8B"], venue: "Science Lab", status: "report_submitted", outcome: "Two models tested; the larger filter collected more clean water.", learnt: "Measure before and after each change.", change: "Collect materials a week earlier." },
  { type: "pitch_workshop", title: "Introduction to Idea Sheets", objective: "Introduce students to describing a problem, user and possible solution.", expected: "Ten completed idea sheets held at school.", on: "2026-12-16", teacher: "u-s-lead", sections: ["9A"], status: "report_due" },
  { type: "visit", title: "Regional Science Centre Visit", objective: "Connect classroom science to working exhibits and careers.", expected: "Every student completes one observation sheet.", on: "2027-01-14", teacher: "u-s-coord", sections: ["8A", "8B"], venue: "Regional Science Centre", status: "submitted" },
  { type: "teacher_training", title: "AI Lesson Planning Workshop", objective: "Plan one AI-supported lesson in every subject department.", expected: "Six lesson plans ready for mentor review.", on: "2027-01-20", teacher: "u-s-coord", sections: [], status: "approved" },
];

const NORTHSTAR: Row[] = [
  { type: "teacher_training", title: "FTSI Orientation for Teaching Staff", objective: "Introduce the six pillars, roles and the reporting cycle.", expected: "Pillar leads agreed for all six pillars.", on: "2026-06-19", teacher: "u-n-coord", sections: [], staff: 18, support: "deliver", status: "accepted", rating: 3, outcome: "Half of the staff attended; two pillar leads agreed.", learnt: "Staff understand the reporting cycle.", change: "Repeat for staff who could not attend." },
  { type: "cyber_capsule", capsule: 1, title: "Cyber Capsule 1: Digital Hygiene (Grade 8)", objective: "Build password hygiene and reporting habits.", expected: "Average quiz score of 55% or higher.", on: "2026-07-30", teacher: "u-n-teacher", sections: ["8A", "8B"], support: "assist", status: "accepted", quiz: 44, rating: 3, outcome: "Both sections attended; quiz scores were below expectation.", learnt: "Basic password rules.", change: "Repeat the phishing segment." },
  { type: "ai_lesson", title: "Introduction to AI Tools", objective: "Introduce Grade 9 students to responsible use of AI tools.", expected: "Students agree a class code for AI use.", on: "2026-09-09", teacher: "u-n-lead", sections: ["9A"], status: "accepted", rating: 3, outcome: "Class code drafted and displayed.", learnt: "Do not share personal details with AI tools.", change: "Improve internet access in the room." },
  { type: "lab_session", title: "Robotics Kit Familiarisation", objective: "Assemble and test the basic robotics kit.", expected: "Each group runs one motor and one sensor.", on: "2026-10-14", teacher: "u-n-lead", sections: ["9B"], venue: "Innovation Lab", status: "report_due", outcome: "Kits assembled.", learnt: "Basic assembly.", change: "", rating: 3, returned: "Attendance matches the full class although three kits were missing. Please confirm the counts and describe the outcome." },
  { type: "cyber_capsule", capsule: 1, title: "Cyber Capsule 1: Digital Hygiene (Grade 9)", objective: "Extend digital hygiene to Grade 9.", expected: "Average quiz score of 55% or higher.", on: "2026-11-11", teacher: "u-n-teacher", sections: ["9A", "9B"], status: "report_due" },
  { type: "expert_talk", title: "Meet a Cyber-Security Professional", objective: "Introduce careers in cyber security.", expected: "Students record two career questions.", on: "2026-11-26", teacher: "u-n-coord", sections: ["10A"], status: "cancelled", cancelled: "Speaker withdrew and no replacement was available before the term assessments." },
  { type: "cyber_capsule", capsule: 1, title: "Cyber Capsule 1: Digital Hygiene (Grade 10)", objective: "Extend digital hygiene to Grade 10.", expected: "Average quiz score of 60% or higher.", on: "2026-12-10", teacher: "u-n-teacher", sections: ["10A"], status: "report_due" },
  { type: "ai_lesson", title: "Fact-Checking AI Answers", objective: "Practise checking AI answers against a textbook.", expected: "Each group corrects at least two facts.", on: "2026-12-22", teacher: "u-n-lead", sections: ["10A"], status: "report_submitted", rate: 0.8, rating: 4, outcome: "Groups corrected errors in three sample answers.", learnt: "Use a second source.", change: "Book the computer room for a double period." },
  { type: "pitch_workshop", title: "Finding Problems Worth Solving", objective: "Help students observe and describe problems around the campus.", expected: "Ten problem statements collected.", on: "2027-01-19", teacher: "u-n-lead", sections: ["9A", "9B"], status: "submitted" },
];

export const ACTIVITIES: ActivityRecord[] = [
  ...build("h", "sch-horizon", "u-h-principal", "u-mentor-1", HORIZON),
  ...build("s", "sch-saraswati", "u-s-principal", "u-mentor-2", SARASWATI),
  ...build("n", "sch-northstar", "u-n-principal", "u-mentor-1", NORTHSTAR),
];

/** Changes for next time that a teacher and a mentor already agreed. */
export const IMPROVEMENTS: ImprovementRecord[] = [
  { id: "imp-1", schoolId: "sch-horizon", activityId: "act-h-7", type: "ai_lesson", text: "Prepare a second dataset for groups that finish early.", proposedSide: "school", proposedByName: nameOf("u-h-lead"), agreedByName: nameOf("u-mentor-1"), agreedAt: "2026-07-27T10:00:00Z" },
];
