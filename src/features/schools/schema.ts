import { z } from "zod";

/** Quick checks before a save. The database functions repeat them and add the programme rules. */
export const teacherCount = z.number("Enter the number of teachers.").int("Enter a whole number of teachers.").min(0).max(1000, "Number of teachers cannot be more than 1000.");
const text = (label: string, min: number, max: number) =>
  z.string().trim().min(min, `${label} needs at least ${min} characters.`).max(max, `${label} can have at most ${max} characters.`);

const details = {
  name: text("School name", 3, 120),
  board: text("Board", 2, 40),
  city: text("City", 2, 60),
  state: text("State", 2, 60),
  teacherCount,
};
const schoolId = z.uuid("School not found.");

export const createSchoolSchema = z.object({ ...details, id: z.uuid(), udiseCode: text("School code", 4, 20) });
export const updateSchoolSchema = z.object({ ...details, schoolId });
export const sessionSchema = z.object({ schoolId, startYear: z.number("Choose a session.").int() });
export const setupItemSchema = z.object({ schoolId, itemId: z.uuid("Setup item not found."), done: z.boolean() });
export const schoolIdSchema = z.object({ schoolId });
export const statusSchema = z.object({ schoolId, status: z.enum(["active", "paused"]), reason: text("Reason", 5, 300) });
