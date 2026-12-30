import { z } from "zod";

export const proposeMentorSchema = z.object({
  schoolId: z.uuid("School not found."),
  mentorId: z.uuid("Choose an active mentor."),
  startsOn: z.iso.date("Choose a start date."),
  note: z.string().trim().max(600, "Handover note can have at most 600 characters."),
});
export const decideMentorSchema = z.object({ id: z.uuid("Proposal not found."), approve: z.boolean() });
