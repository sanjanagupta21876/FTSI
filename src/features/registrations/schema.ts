import { z } from "zod";
import { addPlainDays, parsePlainDate } from "@/lib/dates";
import { findPersonalContact } from "@/lib/privacy";

export const AUDIT_WINDOW_DAYS = 90;

const text = (label: string, min: number, max: number) =>
  z
    .string()
    .trim()
    .min(min, min > 1 ? `${label} needs at least ${min} characters.` : `Enter ${label.toLowerCase()}.`)
    .max(max, `${label} can have at most ${max} characters.`)
    .refine((v) => !findPersonalContact(v), `${label} contains an email address or phone number. Use the contact fields for these.`);
const count = (label: string, max: number) =>
  z.number(`Enter the number of ${label}.`).int(`Enter a whole number of ${label}.`).min(1, `Enter the number of ${label}.`).max(max, `The number of ${label} cannot be more than ${max}.`);
const email = (whose: string) => z.string().trim().toLowerCase().max(200).regex(/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/, `Enter a valid work email address for the ${whose}.`);
const classNumber = z.number("Choose the classes.").int().min(1).max(12);

/** The rules of the public form, used by the form, Demo Mode and the server. The database repeats them. */
export function registrationSchema(today: string) {
  const day = (label: string) =>
    z.iso
      .date(`Choose a ${label} audit date.`)
      .refine((d) => d > today && d <= addPlainDays(today, AUDIT_WINDOW_DAYS), `Choose a ${label} audit date within the next ${AUDIT_WINDOW_DAYS} days.`)
      .refine((d) => parsePlainDate(d).getUTCDay() !== 0, `The ${label} audit date is a Sunday. Choose Monday to Saturday.`);
  const school = z.object({
    schoolName: text("School name", 3, 120),
    board: text("Board", 2, 40),
    city: text("City", 2, 60),
    state: text("State", 2, 60),
    udiseCode: z.string().trim().regex(/^(\d{11})?$/, "A UDISE code has 11 digits. Leave it empty if you do not have it."),
    lowestClass: classNumber,
    highestClass: classNumber,
    studentCount: count("students", 20000),
    teacherCount: count("teachers", 1000),
  });
  const people = z.object({
    principalName: text("Principal's name", 3, 80),
    principalEmail: email("Principal"),
    coordinatorName: text("Coordinator's name", 3, 80),
    coordinatorEmail: email("Coordinator"),
    coordinatorPhone: z
      .string()
      .trim()
      .regex(/^\+?[0-9 ()-]+$/, "Enter the Coordinator's phone number.")
      .refine((v) => { const n = v.replace(/\D/g, "").length; return n >= 10 && n <= 13; }, "Enter a phone number with 10 to 13 digits."),
    principalAgrees: z.literal(true, "Confirm that the Principal agrees to this registration."),
  });
  const audit = z.object({
    auditDate1: day("first"),
    auditDate2: day("second"),
    note: z.string().trim().max(600, "The note can have at most 600 characters.").refine((v) => !findPersonalContact(v), "Remove email addresses and phone numbers from the note."),
  });
  const classesInOrder = [(d: { lowestClass: number; highestClass: number }) => d.lowestClass <= d.highestClass, "The highest class must be the same as or above the lowest class."] as const;
  const datesDiffer = [(d: { auditDate1: string; auditDate2: string }) => d.auditDate1 !== d.auditDate2, "Choose two different audit dates."] as const;
  return {
    steps: [school.refine(...classesInOrder), people, audit.refine(...datesDiffer)] as const,
    full: school.extend(people.shape).extend(audit.shape).refine(...classesInOrder).refine(...datesDiffer),
  };
}

const id = z.uuid("Registration not found.");
export const submissionSchema = z.object({ id: z.uuid("Refresh the page and try again."), trap: z.string() });
export const TRAP_MESSAGE = "We could not accept this form. Refresh the page and fill it in again.";
export const noteSchema = z.object({ id, text: text("Note", 3, 600) });
export const contactedSchema = z.object({ id });
export const declineSchema = z.object({ id, reason: text("Reason", 5, 300) });
export const approveSchema = z.object({ id, isDifferentSchool: z.boolean() });
