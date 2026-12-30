import { z } from "zod";
import { MEETING_DAYS } from "./types";

const schoolId = z.uuid("School not found.");
const count = (label: string) => z.number(`Enter the number of ${label.toLowerCase()}.`).int(`${label} must be a whole number.`).min(0, `${label} must be 0 or more.`).max(200, `${label} cannot be more than 200.`);

export const addClassSchema = z.object({
  schoolId,
  grade: z.number("Enter a grade.").int().min(1, "Grade must be between 1 and 12.").max(12, "Grade must be between 1 and 12."),
  section: z.string().trim().toUpperCase().regex(/^[A-Z]$/, "Section must be a single letter."),
  girls: count("Girls"),
  boys: count("Boys"),
});
export const removeClassSchema = z.object({ schoolId, id: z.uuid("Class section not found.") });
export const pillarLeadSchema = z.object({ schoolId, pillarNumber: z.number().int().min(1).max(6), userId: z.uuid("Choose a person.").nullable() });
export const clubSchema = z.object({
  schoolId,
  id: z.uuid("Club not found.").nullable(),
  name: z.string().trim().min(3, "Club name needs at least 3 characters.").max(80, "Club name can have at most 80 characters."),
  championId: z.uuid("Choose the teacher in charge."),
  meetingDay: z.enum(MEETING_DAYS, "Choose a meeting day."),
});
