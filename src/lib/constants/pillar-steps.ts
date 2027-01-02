/**
 * The seven Toolkit steps of each pillar, with the months they run in. Months count from April (0) to
 * March (11). Source: docs/ftsi/ftsi_context.md, section 4.
 */
export type PillarStep = { title: string; output: string; windows: Array<[from: number, to: number]> };

const step = (title: string, output: string, ...windows: PillarStep["windows"]): PillarStep => ({ title, output, windows });

export const PILLAR_STEPS: Record<number, PillarStep[]> = {
  1: [
    step("AI baseline", "Baseline note", [0, 0]),
    step("AI use policy", "One-page policy", [0, 1]),
    step("School domain and cloud", "Working accounts", [0, 2]),
    step("Teacher certification", "Certificates", [1, 1]),
    step("AI lesson-plan bank", "One lesson from each certified teacher a month", [2, 11]),
    step("Student AI capsules", "Attendance and work", [3, 8]),
    step("AI challenge", "AI project log", [4, 4]),
  ],
  2: [
    step("Cyber baseline", "Baseline note", [0, 0]),
    step("Policy and response team", "Policy and contact chart", [0, 1]),
    step("Teacher certification", "Certificates", [3, 3]),
    step("Capsules for Classes 6 to 12", "Cyber-safety record", [3, 6]),
    step("Student cyber club", "Club log", [3, 11]),
    step("Parent, staff and community sessions", "Attendance and feedback", [3, 10]),
    step("Cyber Month", "Report", [6, 6]),
  ],
  3: [
    step("Council and lab baseline", "Baseline note", [0, 0]),
    step("Form and register the council", "Council list", [0, 1]),
    step("ATL or skill lab plan", "Timetable and log", [2, 2]),
    step("SIC calendar activities", "Activity record", [3, 10]),
    step("Innovation ambassadors", "Log", [3, 11]),
    step("National events", "Registration IDs", [3, 7]),
    step("Hackathon and ideathon", "Prototypes and scores", [7, 7]),
  ],
  4: [
    step("Idea intake", "Idea register and shortlist", [4, 6]),
    step("Startup and IPR basics for Classes 9 to 12", "Attendance and quiz", [5, 5]),
    step("Prototype guidance", "Prototype log", [7, 9]),
    step("Pre-incubation mentoring", "One-page business model", [8, 10]),
    step("IPR filing support", "IPR note or receipt", [9, 10]),
    step("Pitch day", "Pitch scores", [10, 10]),
    step("Exhibitions and incubation", "Entry or referral record", [8, 11]),
  ],
  5: [
    step("Partner map", "Partner list", [0, 0]),
    step("Internships", "Internship diary", [1, 1], [8, 8]),
    step("Industrial visit", "Visit report", [5, 5]),
    step("Expert talks", "Talk record", [5, 5], [9, 9]),
    step("University visit", "Visit report", [6, 7]),
    step("Inter-school exchange", "Exchange note", [7, 7]),
    step("Career record", "Updated after each event", [0, 11]),
  ],
  6: [
    step("Staff skill baseline", "Training plan", [0, 0]),
    step("Staff capacity sessions", "Attendance and feedback", [1, 9]),
    step("Skill and vocational projects", "Student projects", [3, 9]),
    step("Newsletter and magazine", "Four issues and one magazine", [2, 2], [5, 5], [8, 8], [10, 11]),
    step("Evidence pack", "Monthly evidence", [0, 10]),
    step("Badges and certificates", "Recognition list", [11, 11]),
    step("Annual ceremony", "Report", [11, 11]),
  ],
};

const MONTHS = ["April", "May", "June", "July", "August", "September", "October", "November", "December", "January", "February", "March"];

/** The months of a step in words, such as "April to May" or "May and December". */
export const monthsInWords = (windows: PillarStep["windows"]) =>
  windows
    .map(([from, to]) => (from === to ? MONTHS[from] : `${MONTHS[from]} to ${MONTHS[to]}`))
    .join(", ")
    .replace(/, ([^,]*)$/, " and $1");

/** The step the Toolkit calendar asks for now: the one that ends soonest, or else the next to start. */
export function nextToolkitStep(pillarNumber: number, date: string): PillarStep | undefined {
  const month = (Number(date.slice(5, 7)) + 8) % 12;
  const windows = (PILLAR_STEPS[pillarNumber] ?? []).flatMap((s) => s.windows.map(([from, to]) => ({ s, from, to }))).filter((w) => w.to >= month);
  const running = windows.filter((w) => w.from <= month).sort((a, b) => a.to - b.to);
  return (running[0] ?? windows.sort((a, b) => a.from - b.from)[0])?.s;
}
