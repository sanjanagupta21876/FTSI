import { z } from "zod";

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
