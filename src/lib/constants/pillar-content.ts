/**
 * Words on the public pillar pages. Facts come from docs/ftsi/ftsi_context.md and docs/ftsi/ftsi_tasks.csv.
 * Steps, targets, levels, evidence and audit questions are not repeated here. The page reads them from
 * pillar-steps.ts and workspace/reference.ts, so the website and the workspace always agree.
 * No prices, school counts, testimonials or promised results.
 */
export type SupportLevel = "Deliver" | "Assist" | "Guide";

export type PillarContent = {
  /** One line for the card on the home page. */
  summary: string;
  focus: string[];
  headline: string;
  intro: string;
  why: Array<[title: string, text: string]>;
  problems: Array<[problem: string, answer: string]>;
  /** What FTSI does in each of the seven steps, in the order of PILLAR_STEPS. */
  support: Array<[level: SupportLevel, text: string]>;
  activities: { training: string[]; sessions: string[]; events: string[] };
  leadTitle: string;
  roles: { lead: string[]; teacher: string[]; coordinator: string[] };
  students: { explorer: string; analysts: string; practitioner: string; club: string };
  recognition: string[];
  /** A safety or fairness rule that always applies. */
  rule?: string;
  faqs: Array<[question: string, answer: string]>;
};

export const SUPPORT_LEVELS: Array<{ level: SupportLevel; title: string; text: string }> = [
  { level: "Deliver", title: "FTSI runs it", text: "Your school arranges the people, the room and the time." },
  { level: "Assist", title: "FTSI works beside you", text: "Your school leads, with FTSI next to you." },
  { level: "Guide", title: "FTSI gives you the plan", text: "You get a plan or template. Your school does the work and FTSI reviews it." },
];

export const PILLAR_CONTENT: Record<number, PillarContent> = {
  1: {
    summary: "Bring artificial intelligence into lessons with clear rules, trained teachers and real student projects.",
    focus: ["AI literacy for students and teachers", "Responsible use of AI", "AI-enabled lessons", "AI tools and applications", "AI projects and practical work"],
    headline: "Teach with AI, and teach students to question it",
    intro: "This pillar helps your school use AI on purpose. You agree the rules first, certify a group of teachers, and then give every class regular AI lessons and a project of its own.",
    why: [
      ["Students already meet AI", "It is in their phones, searches and homework. School is the right place to learn when to trust it and when to check it."],
      ["Teachers need time and practice", "A tool helps a lesson only when the teacher has tried it, adapted it and seen what changed in class."],
      ["Rules make it fair", "A short, shared policy on age limits, privacy and honest work protects students and answers parents' questions."],
    ],
    problems: [
      ["Every teacher follows a different rule on AI", "One page of agreed rules, approved by the school"],
      ["Training happens once and is forgotten", "Certified teachers each add one AI lesson to a shared bank every month"],
      ["Students copy AI answers without checking them", "Classes practise challenging an AI answer and stating how they used AI"],
      ["Nobody knows which classes have working devices", "A list of devices and internet for each class, made in April"],
    ],
    support: [
      ["Deliver", "Studies your survey answers and shows the skill gaps."],
      ["Guide", "Gives a sample policy and reviews your changes."],
      ["Assist", "Advises on safe settings and access for school-owned accounts."],
      ["Deliver", "Trains teachers and assesses an AI lesson from each one."],
      ["Guide", "Supplies a lesson template and reviews examples."],
      ["Assist", "Provides the content and leads the first session for each age group."],
      ["Assist", "Sets the challenge and joins the jury."],
    ],
    activities: {
      training: ["AI certification for teachers, with an assessed lesson", "Monthly review of lessons in the AI lesson-plan bank"],
      sessions: ["AI capsules, two periods for each class a month", "Staff and student survey on how AI is used today"],
      events: ["AI quiz", "AI challenge, with student projects and a jury"],
    },
    leadTitle: "AI lead",
    roles: {
      lead: ["Checks the baseline, policy, certificates and lesson bank", "Plans the capsules and the AI challenge", "Reports each activity"],
      teacher: ["Completes AI certification, if nominated", "Teaches the follow-up capsules and collects student work", "Adds lessons to the bank and notes what changed"],
      coordinator: ["Drafts the policy and lists who may use school accounts", "Reserves periods and arranges cover during training"],
    },
    students: {
      explorer: "Sort data, find a pattern and challenge one answer given by AI.",
      analysts: "Build a simple AI application for a problem in the school.",
      practitioner: "Complete a subject project with AI, and explain its risks and bias.",
      club: "Students who want more can join the Responsible AI chapter.",
    },
    recognition: ["AI certificates for teachers who complete training and assessment", "Student projects judged in the AI challenge", "Names on the school's recognition list in March"],
    faqs: [
      ["Which AI tools will our school use?", "Your school decides. The AI policy lists the tools you allow and how students must say that they used them. FTSI gives a sample policy and reviews yours."],
      ["Do all teachers need to be certified?", "No. FTSI suggests that 40% of teachers earn AI certification in the year. Your school agrees its own target."],
      ["We have few devices. Can we still start?", "Yes. In April the school lists the devices and internet available to each class, and the year is planned around what you have."],
      ["How much class time does it take?", "Plan for two periods for each class a month while the AI capsules run, from July to December."],
    ],
  },
  2: {
    summary: "Make safe and responsible behaviour online a habit for students, staff and parents.",
    focus: ["Cybersecurity awareness", "Digital safety education", "Everyday cyber hygiene", "Responsible behaviour online", "Workshops and campaigns"],
    headline: "Help every child stay safe online, and know what to do when something goes wrong",
    intro: "This pillar gives your school a cyber safety policy, a named response team and regular lessons for Classes 6 to 12. Parents, staff and the community take part too.",
    why: [
      ["Online life is part of school life", "Messages, games and social media follow students into class. Safe habits need regular lessons, as road safety does."],
      ["Quick, calm action matters", "When something happens, students and staff should already know whom to tell and what to do first."],
      ["Parents are partners", "Good habits last when home and school give the same advice."],
    ],
    problems: [
      ["Cyber safety is one talk a year", "Capsules for every class from July to October, with a quiz at the start and the end"],
      ["No one is sure who handles an incident", "A response team with a contact chart that the school has practised"],
      ["Students hide problems out of fear", "Trained teachers, and a clear and kind way to ask for help"],
      ["Parents hear about risks too late", "Sessions for parents, staff and the community during the year"],
    ],
    support: [
      ["Deliver", "Studies survey answers on digital habits and ranks the risks."],
      ["Guide", "Shares a sample policy and a response chart."],
      ["Deliver", "Trains and assesses teachers, using made-up cases."],
      ["Assist", "Leads the first capsule for each class stage and supplies the materials."],
      ["Guide", "Shares the club calendar and mentors the club's leaders."],
      ["Deliver", "Brings an expert to lead a session for each audience."],
      ["Assist", "Supplies the campaign kit and reviews the messages."],
    ],
    activities: {
      training: ["Cyber safety certification for teachers", "Practice run of the response team's contact chart"],
      sessions: ["Cyber capsules for Classes 6 to 12, two periods for each class a month", "Sessions for parents, staff and the community"],
      events: ["Cyber Month in October, with a quiz and a community drive", "Student cyber club, every two weeks"],
    },
    leadTitle: "Cyber lead",
    roles: {
      lead: ["Checks the policy, contact chart and certificates", "Plans the capsules and Cyber Month", "Reports each activity"],
      teacher: ["Completes cyber certification, if selected", "Teaches the capsules and records quiz scores", "Supervises the cyber club"],
      coordinator: ["Names the Principal, counsellor and IT contact in the response team", "Invites parents and the community"],
    },
    students: {
      explorer: "Practise privacy, strong passwords and kind behaviour online.",
      analysts: "Spot the risks in made-up phishing messages, deepfakes and social posts.",
      practitioner: "Explain a fraud pattern, the ways to report it, and a career in cyber security.",
      club: "The Cyber Security chapter meets every two weeks and runs campaigns for the community.",
    },
    recognition: ["Cyber certificates for teachers who complete training and assessment", "Student club leaders and champions of Cyber Month", "Names on the school's recognition list in March"],
    rule: "If a student is harmed or threatened online, make the student safe, save the evidence and inform the parents. Report it at cybercrime.gov.in or call 1930, and follow your school's child protection policy.",
    faqs: [
      ["Do we share details of an incident with FTSI?", "No. Incident details stay at your school. FTSI helps you prepare the policy, the team and the training. It never collects case records."],
      ["Which classes take part?", "Classes 6 to 12. The lessons change by age, from passwords and kindness to fraud patterns and the basics of cyber law."],
      ["Is this only for computer teachers?", "No. Your school selects teachers from any subject. FTSI suggests that 40% of teachers earn cyber certification."],
      ["How will we know that it worked?", "Students take a quiz at the start and at the end. FTSI suggests a rise of 20 points. Your school agrees its own target."],
    ],
  },
  3: {
    summary: "Build an active School Innovation Council and a lab that students use every week.",
    focus: ["Innovation and creativity", "School Innovation Council (SIC)", "Problem solving", "Design thinking", "Projects and competitions"],
    headline: "Turn a good lab and a few ideas into a habit of solving problems",
    intro: "This pillar helps your school form and register its School Innovation Council (SIC), put the lab on the timetable, and take student teams from a real problem to a tested prototype.",
    why: [
      ["Making is a way of learning", "Fixing something real gives students a reason to use the science and maths they are taught."],
      ["A council keeps it going", "When teachers, students and an outside expert share the work, innovation does not depend on one keen teacher."],
      ["Testing builds judgement", "Showing a prototype to real users teaches students to listen, measure and improve."],
    ],
    problems: [
      ["The lab opens only for events", "Weekly lab periods for each group, with a usage log"],
      ["The council exists only on paper", "A registered council that works through its calendar of activities"],
      ["Projects are models, not solutions", "Teams test prototypes with users and write down the feedback"],
      ["Chances to compete are missed", "Shared deadlines and reviewed drafts for national events"],
    ],
    support: [
      ["Deliver", "Reviews council records and lab equipment, and lists the gaps."],
      ["Guide", "Reviews who is on the council and shares a plan."],
      ["Assist", "Trains the lab lead and drafts a plan for using the lab."],
      ["Guide", "Reviews the calendar and the draft reports."],
      ["Guide", "Mentors the ambassadors in their work."],
      ["Guide", "Shares deadlines and reviews draft entries."],
      ["Assist", "Sets the themes, supplies the scoring guide and joins the jury."],
    ],
    activities: {
      training: ["Training for the lab lead", "Briefing for teacher champions and student ambassadors"],
      sessions: ["Timetabled lab periods every week", "SIC calendar activities from July to February"],
      events: ["Hackathon and ideathon in November", "National innovation events"],
    },
    leadTitle: "SIC lead",
    roles: {
      lead: ["Checks the council's registration and its activity reports", "Plans the SIC calendar and the hackathon", "Reports each activity"],
      teacher: ["Runs supervised lab periods and keeps the log", "Guides teams as they test prototypes", "Supports the student ambassadors"],
      coordinator: ["Forms the council and registers it on the official portal", "Submits reports and approved entries from the school's own account"],
    },
    students: {
      explorer: "Find a problem nearby and build a simple model that could solve it.",
      analysts: "Use design thinking, test a prototype and write down what users say.",
      practitioner: "Lead a project team and coach younger students.",
      club: "The Innovation and Young Inventors chapter is open to students who like to build.",
    },
    recognition: ["Student innovation ambassadors, chosen regardless of marks", "Prototypes scored by a jury at the hackathon", "Registration records for national events"],
    faqs: [
      ["What is an SIC?", "SIC means School Innovation Council. It is a team of teachers, students and an outside expert that plans innovation activities for the school."],
      ["Do we need an Atal Tinkering Lab?", "The lab plan works with an Atal Tinkering Lab (ATL) or a skill lab. In April, the baseline compares your equipment list with what is really there."],
      ["Who files the council's reports?", "Your school does, from its own portal account. FTSI reviews the drafts."],
      ["How are ambassadors chosen?", "Your school chooses four to six students across the four clubs. Marks do not decide it."],
    ],
  },
  4: {
    summary: "Take student ideas from a first sketch to a prototype, a simple business model and a pitch.",
    focus: ["Entrepreneurial thinking", "Startup awareness", "Developing and testing ideas", "Intellectual property rights (IPR)", "Prototypes and incubation"],
    headline: "Give good ideas somewhere to go after the science fair",
    intro: "This pillar collects student ideas, mentors the strongest teams and teaches them how to protect and present their work. It ends with a pitch to an outside jury and a route to exhibitions or an incubator.",
    why: [
      ["Ideas need a next step", "Most school projects end on display day. Mentoring shows students how an idea becomes something people can use."],
      ["Students should know their rights", "Showing an idea too early can make it harder to protect. The basics of IPR help students choose the right moment."],
      ["These skills help in any career", "Talking to users, working out costs and presenting clearly are useful far beyond startups."],
    ],
    problems: [
      ["Good ideas stop at the science fair", "An idea register, and up to ten teams chosen for more help"],
      ["Ideas are shown before they are protected", "An IPR check before anything is shown in public"],
      ["Students build before asking anyone", "Teams interview possible users and review costs and needs"],
      ["No audience outside the school", "Pitch day with outside judges, then exhibitions and incubators"],
    ],
    support: [
      ["Assist", "Provides the idea sheet and joins the selection."],
      ["Deliver", "Brings an expert to teach the basics of startups and IPR."],
      ["Assist", "Reviews each team's prototype every month."],
      ["Deliver", "Mentors teams on a one-page business model."],
      ["Assist", "Guides the rights check, the search and the forms."],
      ["Assist", "Brings outside judges and a scoring guide."],
      ["Guide", "Finds suitable events and introduces incubators."],
    ],
    activities: {
      training: ["Startup and IPR basics for Classes 9 to 12", "One teacher mentor for every two or three teams"],
      sessions: ["Monthly prototype reviews", "Weekly check-ins during pre-incubation mentoring"],
      events: ["Idea intake from August to October", "Pitch day in February, with an outside jury", "Exhibitions and visits to incubators"],
    },
    leadTitle: "Enterprise lead",
    roles: {
      lead: ["Checks the idea register, prototype log and IPR notes", "Plans the idea intake and pitch day", "Reports each activity"],
      teacher: ["Mentors two or three teams", "Helps teams review user needs, costs and the solution", "Records user tests in the lab"],
      coordinator: ["Collects idea sheets and records who created each idea", "Obtains a guardian's agreement before any filing"],
    },
    students: {
      explorer: "Explain what an inventor does and what an entrepreneur does.",
      analysts: "Submit an idea sheet and interview five possible users.",
      practitioner: "Build a business model and pitch it to a jury.",
      club: "Teams often begin in the Innovation and Young Inventors chapter.",
    },
    recognition: ["Pitch day scores from an outside jury", "A filing receipt, where a team chooses to file", "Entry or referral records from exhibitions and incubators"],
    rule: "IPR is checked before an idea is shown in public. A parent or guardian must agree before any filing for a student under 18.",
    faqs: [
      ["Will every idea be patented?", "No. Filing is optional. Each idea gets an IPR check, and the school decides with the family whether filing makes sense."],
      ["Who pays for a filing?", "Your school's management approves any optional filing and its payment beforehand. Nothing is filed without that approval."],
      ["Which classes can take part?", "Every class stage from 6 to 12 has an activity. The startup and IPR basics session is for Classes 9 to 12."],
      ["How many teams are mentored?", "Up to ten teams are shortlisted. FTSI suggests that five of them go on to pre-incubation mentoring."],
    ],
  },
  5: {
    summary: "Open the school to industry, universities and experts through visits, talks and internships.",
    focus: ["Meetings with industry", "Expert sessions", "Institutional partnerships", "Exposure visits", "Career awareness and mentorship"],
    headline: "Show students where their subjects lead",
    intro: "This pillar builds a list of partners around your school, then uses it. Students hear from experts, visit a workplace and a university, and keep a record of what they learnt.",
    why: [
      ["Careers are easier to choose when seen", "Meeting people at work tells students more than a list of job titles."],
      ["Partners are closer than you think", "Parents, former students and local employers are often glad to help when the school asks clearly."],
      ["Reflection turns a trip into learning", "A short record after each visit helps students connect it with their subjects and plans."],
    ],
    problems: [
      ["Visits are rare and depend on personal contacts", "A partner list that the school owns and updates"],
      ["A trip ends when the bus returns", "A learning sheet for the visit and a career record after it"],
      ["Students see few kinds of work", "Talks, an industrial visit, a university visit and internships"],
      ["Schools work alone", "An exchange with another school on a shared theme"],
    ],
    support: [
      ["Assist", "Shares a template and adds introductions."],
      ["Guide", "Shares available placements and a diary format."],
      ["Assist", "Introduces the host and supplies a learning sheet."],
      ["Deliver", "Arranges the speaker and briefs them."],
      ["Assist", "Connects you with the university and plans the tour."],
      ["Assist", "Introduces schools and helps agree a shared theme."],
      ["Guide", "Provides a format and reviews samples."],
    ],
    activities: {
      training: ["Career records for students after each event", "Internship diaries"],
      sessions: ["Expert talks in September, then every term", "Internships in May and December"],
      events: ["Industrial visit in September", "University visit in October or November", "Inter-school exchange in November"],
    },
    leadTitle: "Careers lead",
    roles: {
      lead: ["Checks the partner list, visit reports and career records", "Plans the visits and talks", "Reports each activity"],
      teacher: ["Stays present whenever an outside expert meets students", "Supervises visits", "Checks that students record what they learnt"],
      coordinator: ["Lists parents, former students and local employers who can help", "Approves hosts, transport and adult supervision"],
    },
    students: {
      explorer: "Ask a visiting professional about the work they do.",
      analysts: "Trace how one product is made during a visit.",
      practitioner: "Complete a short internship or a campus lab visit.",
      club: "The Industry Explorers chapter is for students who are curious about work.",
    },
    recognition: ["Internship diaries that students can keep", "A career record for each student who takes part", "Visit and talk reports filed as proof of the school's work"],
    rule: "A member of staff is present whenever an outside expert meets students, online or in person.",
    faqs: [
      ["Do we need partners before we join?", "No. Making the partner list is the first step, in April. FTSI shares a template and adds introductions."],
      ["Who is responsible for safety on visits?", "Your school approves the host, the transport and the adults in charge, and obtains permission from parents."],
      ["Can talks be held online?", "Yes. A member of staff must be present online too."],
      ["Who can do an internship?", "Internships are planned for Classes 11 and 12. Your school selects the students and obtains permission."],
    ],
  },
  6: {
    summary: "Train staff through the year, keep proof of the work and celebrate what the school achieves.",
    focus: ["Teacher training", "Leadership development", "Capacity-building workshops", "Performance assessment", "Certificates and recognition"],
    headline: "Grow your staff, prove the progress and celebrate it",
    intro: "This pillar holds the other five together. It plans staff training for the year, files the evidence every month and closes with certificates and an annual ceremony.",
    why: [
      ["Schools improve when teachers do", "A plan based on what staff need is better than a set of unconnected workshops."],
      ["Proof builds trust", "Parents and management can see progress when records are complete and up to date."],
      ["Recognition keeps people going", "Thanking staff and students in public shows that the effort was noticed."],
    ],
    problems: [
      ["Training is not planned or recorded", "A yearly training plan, with hours kept for each member of staff"],
      ["Evidence is collected in a rush in March", "Dated evidence filed every month and complete by the end of February"],
      ["Good work is not seen outside the class", "Four newsletters and one magazine, with student editors"],
      ["Support staff are left out", "Sessions planned for teaching and non-teaching staff"],
    ],
    support: [
      ["Deliver", "Studies skill self-checks and recommends a training plan."],
      ["Deliver", "Runs the agreed sessions and refreshers."],
      ["Guide", "Shares project briefs and scoring guides."],
      ["Guide", "Provides a layout and reviews the draft."],
      ["Assist", "Provides formats and reviews the evidence each month."],
      ["Assist", "Sets the criteria and prepares the certificates."],
      ["Assist", "Presents the Partner School certificate."],
    ],
    activities: {
      training: ["At least four staff sessions from May to January", "Refresher sessions where staff need them"],
      sessions: ["Skill and vocational projects for students", "Monthly evidence review with your mentor"],
      events: ["Four newsletters and one magazine", "Annual ceremony in March, with families"],
    },
    leadTitle: "Recognition lead",
    roles: {
      lead: ["Checks the training plan, session records and evidence", "Plans the publications and the ceremony", "Reports each activity"],
      teacher: ["Attends the planned sessions and gives feedback", "Reviews student skill projects", "Checks permission before each issue is published"],
      coordinator: ["Reserves sessions and keeps a log of training hours", "Files dated evidence in the school's own folders"],
    },
    students: {
      explorer: "Complete a hands-on skill project.",
      analysts: "Complete a skill project linked to a subject.",
      practitioner: "Put together a career and college portfolio.",
      club: "Student editors work with a teacher on the newsletter and the magazine.",
    },
    recognition: ["Badges and certificates in March, awarded against agreed criteria", "A Partner School certificate, presented at the annual ceremony", "A one-page summary of what changed in the year"],
    faqs: [
      ["Do these sessions count towards CBSE training hours?", "CBSE asks teachers for at least 50 hours of training a year. FTSI helps you record the hours. Check the current CBSE guidance to see which hours count."],
      ["Is there an official rating?", "No. The levels are FTSI's own guide to show progress from April to March. They are not a government or board rating."],
      ["Are non-teaching staff included?", "Yes. The plan keeps slots for non-teaching staff too."],
      ["Where is our evidence kept?", "In your school's own drive. FTSI keeps links and numbers, not student names or photos."],
    ],
  },
};
