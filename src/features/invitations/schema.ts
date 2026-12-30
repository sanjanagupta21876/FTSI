import { z } from "zod";
import { ALL_ROLES, type AppRole } from "@/lib/constants/roles";

const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address."));
const fullName = z.string().trim().min(3, "Full name needs at least 3 characters.").max(80, "Full name can have at most 80 characters.");

export const inviteSchema = z.object({
  fullName,
  email,
  role: z.enum(ALL_ROLES as [AppRole, ...AppRole[]], "Choose a role."),
  schoolId: z.string().nullable(),
});
export const resendSchema = z.object({ id: z.uuid("Invitation not found.") });
export const teachersSchema = z.object({
  schoolId: z.string(),
  people: z.array(z.object({ fullName, email })).min(1, "Add at least one teacher.").max(60, "Invite at most 60 teachers at a time."),
});

export type PastedPerson = { line: number; fullName: string; email: string; problem: string | null };

/**
 * Reads a pasted list of staff, one person a line: a name and an email address in either order, split by a
 * comma, a tab or a semicolon, as copied from a spreadsheet. `known` holds addresses already in the school.
 */
export function readPastedPeople(text: string, known: ReadonlySet<string>): PastedPerson[] {
  const seen = new Set<string>();
  return text.split(/\r?\n/).flatMap((raw, i) => {
    if (!raw.trim()) return [];
    const parts = raw.split(/[\t,;]/).map((p) => p.trim().replace(/^"|"$/g, "")).filter(Boolean);
    const at = parts.findIndex((p) => p.includes("@"));
    const address = at < 0 ? "" : parts[at]!.replace(/^<|>$/g, "").toLowerCase();
    const name = parts.filter((_, n) => n !== at).join(" ");
    const checked = z.object({ fullName, email }).safeParse({ fullName: name, email: address });
    const problem = !checked.success ? checked.error.issues[0]!.message
      : seen.has(address) ? "This address is in the list twice."
      : known.has(address) ? "Already in the team or invited."
      : null;
    seen.add(address);
    return [{ line: i + 1, fullName: name, email: address, problem }];
  });
}
