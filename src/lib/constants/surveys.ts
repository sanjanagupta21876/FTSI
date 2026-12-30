import type { SurveyTotalRecord } from "@/lib/workspace/types";

/**
 * Draft statements written for FTSI OS. The Toolkit names the surveys but does not supply their questions,
 * so the printed sheets say DRAFT until FTSI approves them. Set `SURVEYS_APPROVED` to true after approval.
 */
export const SURVEYS_APPROVED = false;

/** Yes 2, Partly 1, No 0. Every part has five statements, so one person gives 0 to 10 points. */
export const SURVEY_POINTS = 10;

export type SurveyPart = { key: SurveyTotalRecord["survey"]; title: string; statements: string[] };
export type SurveySheet = { key: "teacher" | "student"; title: string; who: string; parts: SurveyPart[] };

export const SURVEY_SHEETS: SurveySheet[] = [
  {
    key: "teacher", title: "Teacher survey", who: "All teachers who take classes",
    parts: [{
      key: "teacher_ai", title: "Using AI in teaching",
      statements: [
        "I can explain to a colleague what an AI tool can and cannot do.",
        "I have used an AI tool to prepare or teach a lesson this term.",
        "I check what an AI tool tells me before I use it in class.",
        "I know what our school allows when students use AI.",
        "I can help a student use AI for learning without copying.",
      ],
    }],
  },
  {
    key: "student", title: "Student survey", who: "Students of Classes 6 to 12",
    parts: [
      {
        key: "student_ai", title: "Learning with AI",
        statements: [
          "I can say what an AI tool is, in my own words.",
          "I know that an AI tool can give a wrong answer.",
          "I check an AI answer in a book or with a teacher.",
          "I tell my teacher when I have used AI in my work.",
          "I do not type private details into an AI tool.",
        ],
      },
      {
        key: "student_cyber", title: "Staying safe online",
        statements: [
          "I use a different, strong password for each important account.",
          "I can spot a message that is trying to trick me.",
          "I know which photos and details I should not share online.",
          "I know which adult at school to tell if something goes wrong online.",
          "I know that people can report online crime by calling 1930.",
        ],
      },
    ],
  },
];

export const SURVEY_PARTS: SurveyPart[] = SURVEY_SHEETS.flatMap((s) => s.parts);

/** Average percentage from the total points of all sheets. */
export const surveyAverage = (respondents: number, points: number) => Math.round((points / (respondents * SURVEY_POINTS)) * 10_000) / 100;
export const surveyTotal = (respondents: number, average: number) => Math.round((average / 100) * respondents * SURVEY_POINTS);
