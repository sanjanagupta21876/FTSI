/** The choices on the registration form and their words. The database accepts the same keys. */
export const SCHOOL_CATEGORIES = { private: "Private", aided: "Government-aided", government: "State government", central: "Central government", other: "Other" } as const;
export const INTERNET = { none: "No internet", some: "In some rooms", most: "In most rooms", all: "In every room" } as const;
export const INNOVATION_LAB = { none: "No", atl: "Yes, an Atal Tinkering Lab (ATL)", other: "Yes, a robotics or other lab" } as const;
export const STUDENT_GROUPS = { primary: "Classes 1 to 5", middle: "Classes 6 to 8", secondary: "Classes 9 and 10", senior: "Classes 11 and 12" } as const;
export const INITIATIVES = {
  ai: "Artificial intelligence",
  cyber: "Cyber safety",
  stem: "STEM education",
  innovation: "Innovation and entrepreneurship",
  teachers: "Teacher training",
  partners: "Work with industry or other institutions",
} as const;
export const ANSWERS = { yes: "Yes", partly: "Partly", no: "Not yet" } as const;

/** The short survey before joining. It is not the 18-question readiness audit, which happens after joining. */
export const SURVEY = {
  digital: { area: "Digital tools", question: "Do most teachers use digital tools in their lessons?" },
  teachers: { area: "Teacher readiness", question: "Have some teachers been trained in AI or cyber safety?" },
  students: { area: "Student exposure", question: "Have students worked with AI, coding or robotics at school?" },
  labs: { area: "Innovation space", question: "Is there a lab or room where students build and test ideas?" },
  cyber: { area: "Cyber safety", question: "Do students and staff learn how to stay safe online?" },
  leadership: { area: "Leadership support", question: "Can the school give time in the timetable for this work?" },
  partners: { area: "Partners", question: "Does the school work with a company, college or other partner?" },
} as const;

export type SurveyKey = keyof typeof SURVEY;
export type SurveyAnswer = keyof typeof ANSWERS;
export type InitiativeKey = keyof typeof INITIATIVES;
export type StudentGroup = keyof typeof STUDENT_GROUPS;
export const keysOf = <T extends object>(o: T) => Object.keys(o) as [keyof T & string, ...Array<keyof T & string>];
