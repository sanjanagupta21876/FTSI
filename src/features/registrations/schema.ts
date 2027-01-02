import { z } from "zod";
import { addPlainDays, parsePlainDate } from "@/lib/dates";
import { findPersonalContact } from "@/lib/privacy";
import { ANSWERS, INITIATIVES, INNOVATION_LAB, INTERNET, SCHOOL_CATEGORIES, STUDENT_GROUPS, SURVEY, keysOf } from "./options";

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
const phone = (message: string) =>
  z.string().trim().regex(/^\+?[0-9 ()-]+$/, message).refine((v) => { const n = v.replace(/\D/g, "").length; return n >= 10 && n <= 13; }, "Enter a phone number with 10 to 13 digits.");
const total = (label: string, max: number) => z.number(`Enter the number of ${label}. Use 0 if there are none.`).int(`Enter a whole number of ${label}.`).min(0, `Enter a whole number of ${label}.`).max(max, `The number of ${label} cannot be more than ${max}.`);
const choice = <K extends string>(keys: readonly [K, ...K[]], message: string) => z.enum(keys, message);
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
  });
  const strength = z.object({ lowestClass: classNumber, highestClass: classNumber, studentCount: count("students", 20000), teacherCount: count("teachers", 1000) });
  const year = Number(today.slice(0, 4));
  const about = z.object({
    address: text("Address", 5, 300),
    pinCode: z.string().trim().regex(/^[1-9]\d{5}$/, "A PIN code has 6 digits."),
    website: z.string().trim().max(200).regex(/^(https?:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?)?$/i, "Enter the full website address, starting with https://. Leave it empty if there is none."),
    schoolEmail: email("school"),
    schoolPhone: phone("Enter the school's phone number."),
    category: choice(keysOf(SCHOOL_CATEGORIES), "Choose the school category."),
  });
  const size = z.object({
    affiliationNo: text("Affiliation number", 0, 40),
    medium: text("Medium of instruction", 2, 60),
    establishedYear: z.number().int().min(1700, "Check the year the school started.").max(year, "Check the year the school started.").nullable(),
    nonTeachingCount: total("non-teaching staff", 1000),
    sectionCount: total("sections", 400),
    studentGroups: z.object(Object.fromEntries(keysOf(STUDENT_GROUPS).map((k) => [k, total("students in each group", 20000).nullable()])) as Record<keyof typeof STUDENT_GROUPS, z.ZodNullable<z.ZodNumber>>),
  });
  const facilities = z.object({
    computerLabs: total("computer labs", 50),
    scienceLabs: total("science labs", 50),
    smartClassrooms: total("smart classrooms", 400),
    internet: choice(keysOf(INTERNET), "Choose where there is internet."),
    innovationLab: choice(keysOf(INNOVATION_LAB), "Choose an answer about the innovation lab."),
    digitalTools: text("Digital learning tools", 0, 300),
    otherFacilities: text("Other facilities", 0, 300),
  });
  const wishes = z.object({
    initiatives: z.array(choice(keysOf(INITIATIVES), "Choose from the list.")),
    pillars: z.array(z.number().int().min(1).max(6)).min(1, "Choose at least one pillar."),
    topPillar: z.number("Choose the most important pillar.").int().min(1, "Choose the most important pillar.").max(6),
    expectations: text("What you expect", 0, 600),
  });
  const survey = z.object({
    survey: z.object(Object.fromEntries(keysOf(SURVEY).map((k) => [k, choice(keysOf(ANSWERS), `Answer the question about ${SURVEY[k].area.toLowerCase()}.`)])) as Record<keyof typeof SURVEY, z.ZodEnum<{ yes: "yes"; partly: "partly"; no: "no" }>>),
    improve: text("What to improve first", 3, 300),
  });
  const people = z.object({
    principalName: text("Principal's name", 3, 80),
    principalEmail: email("Principal"),
    coordinatorName: text("Coordinator's name", 3, 80),
    coordinatorEmail: email("Coordinator"),
    coordinatorPhone: phone("Enter the Coordinator's phone number."),
    principalAgrees: z.literal(true, "Confirm that the Principal agrees to this registration."),
  });
  const audit = z.object({
    auditDate1: day("first"),
    auditDate2: day("second"),
    note: z.string().trim().max(600, "The note can have at most 600 characters.").refine((v) => !findPersonalContact(v), "Remove email addresses and phone numbers from the note."),
  });
  const classesInOrder = [(d: { lowestClass: number; highestClass: number }) => d.lowestClass <= d.highestClass, "The highest class must be the same as or above the lowest class."] as const;
  const datesDiffer = [(d: { auditDate1: string; auditDate2: string }) => d.auditDate1 !== d.auditDate2, "Choose two different audit dates."] as const;
  const groupsFit = [
    (d: { studentCount: number; profile: { studentGroups: Record<string, number | null> } }) => Object.values(d.profile.studentGroups).reduce<number>((n, v) => n + (v ?? 0), 0) <= d.studentCount,
    "The class groups add up to more than the total number of students.",
  ] as const;
  const topIsChosen = [(d: { profile: { pillars: number[]; topPillar: number } }) => d.profile.pillars.includes(d.profile.topPillar), "The most important pillar must be one of those you chose."] as const;
  const profile = about.extend(size.shape).extend(facilities.shape).extend(wishes.shape).extend(survey.shape);
  return {
    /** One for each step of the form, in order. */
    steps: {
      school: school.extend({ profile: about }),
      strength: strength.extend({ profile: size }).refine(...classesInOrder).refine(...groupsFit),
      facilities: z.object({ profile: facilities }),
      wishes: z.object({ profile: wishes }).refine(...topIsChosen),
      survey: z.object({ profile: survey }),
      people,
      audit: audit.refine(...datesDiffer),
    },
    full: school.extend(strength.shape).extend(people.shape).extend(audit.shape).extend({ profile }).refine(...classesInOrder).refine(...groupsFit).refine(...topIsChosen).refine(...datesDiffer),
  };
}

const id = z.uuid("Registration not found.");
export const submissionSchema = z.object({ id: z.uuid("Refresh the page and try again."), trap: z.string() });
export const TRAP_MESSAGE = "We could not accept this form. Refresh the page and fill it in again.";
export const noteSchema = z.object({ id, text: text("Note", 3, 600) });
export const contactedSchema = z.object({ id });
export const declineSchema = z.object({ id, reason: text("Reason", 5, 300) });
export const approveSchema = z.object({ id, isDifferentSchool: z.boolean(), sendInvitations: z.boolean() });
export const askSchema = z.object({ id, question: text("Question", 5, 600) });
export const lookupSchema = z.object({ reference: z.string().trim().toUpperCase().regex(/^FTSI-[0-9A-F]{8}$/, "A reference looks like FTSI-1A2B3C4D."), email: z.string().trim().toLowerCase().min(3, "Enter the work email address of the Principal or the Coordinator.").max(200) });
export const answerSchema = lookupSchema.extend({ answer: text("Your answer", 2, 1000) });
