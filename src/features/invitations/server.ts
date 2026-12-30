import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { ROLE_META } from "@/lib/constants/roles";
import { saveFailed } from "@/lib/database/save";
import { createServerSupabaseClient } from "@/lib/database/server";
import { getEmailProvider, isEmailReady } from "@/lib/email";
import { getAppUrl } from "@/lib/env";
import { logServerError } from "@/lib/logging";
import type { Outcome } from "@/lib/outcome";
import { inviteSchema, resendSchema, teachersSchema } from "./schema";

type Client = NonNullable<Awaited<ReturnType<typeof createServerSupabaseClient>>>;
type Invited = { name: string; email: string; role: string; schoolName: string | null; url: string };

/** Only the hash is stored, so the link exists in the email or on the inviter's screen and nowhere else. */
const newToken = () => {
  const token = randomBytes(32).toString("base64url");
  return { url: `${getAppUrl()}/invite/${token}`, hash: createHash("sha256").update(token).digest("hex") };
};

const invalid = (error: { issues: Array<{ message: string }> }): Outcome => ({ ok: false, message: error.issues[0]?.message ?? "Please check the form." });

async function schoolName(db: Client, id: string | null) {
  return id ? ((await db.from("schools").select("name").eq("id", id).maybeSingle()).data?.name ?? null) : null;
}

/** Sends the email, or returns the link to copy when email is not set up or did not go out. */
async function deliver(person: Invited): Promise<{ sent: boolean; link?: { name: string; url: string } }> {
  const link = { name: person.name, url: person.url };
  if (!isEmailReady()) return { sent: false, link };
  const place = person.schoolName ? ` at ${person.schoolName}` : "";
  const result = await getEmailProvider().send({
    to: person.email,
    subject: "Your invitation to FTSI OS",
    text: `Hello ${person.name},\n\nYou are invited to join FTSI OS as ${person.role}${place}.\n\nOpen this link to join. It works once and for 7 days:\n${person.url}\n\nIf you did not expect this, you can ignore it.`,
  });
  if (result.ok) return { sent: true };
  logServerError("invitation email", result.error);
  return { sent: false, link };
}

const copyNote = () => (isEmailReady() ? "The email could not be sent. Copy the link and share it yourself." : "Email is not set up, so nothing was sent. Copy the link and share it yourself.");

export async function createInvitation(db: Client, input: unknown): Promise<Outcome> {
  const parsed = inviteSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { fullName, email, role, schoolId } = parsed.data;
  const { url, hash } = newToken();
  const { error } = await db.rpc("rpc_create_invitation", { p_role: role, p_school_id: schoolId, p_email: email, p_full_name: fullName, p_token_hash: hash });
  if (error) return saveFailed(error);
  const { sent, link } = await deliver({ name: fullName, email, role: ROLE_META[role].label, schoolName: await schoolName(db, schoolId), url });
  return sent ? { ok: true, message: `Invitation emailed to ${fullName}.` } : { ok: true, message: `Invitation ready for ${fullName}. ${copyNote()}`, links: [link!] };
}

export async function resendInvitation(db: Client, input: unknown): Promise<Outcome> {
  const parsed = resendSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { data: row } = await db.from("invitations").select("email, full_name, role, school_id").eq("id", parsed.data.id).maybeSingle();
  if (!row) return { ok: false, message: "Invitation not found." };
  const { url, hash } = newToken();
  const { error } = await db.rpc("rpc_resend_invitation", { p_id: parsed.data.id, p_token_hash: hash });
  if (error) return saveFailed(error);
  const name = row.full_name ?? "this person";
  const { sent, link } = await deliver({ name, email: row.email, role: ROLE_META[row.role].label, schoolName: await schoolName(db, row.school_id), url });
  return sent
    ? { ok: true, message: `Invitation emailed to ${name}. Any earlier link has stopped working.` }
    : { ok: true, message: `New link ready for ${name}. Any earlier link has stopped working. ${copyNote()}`, links: [link!] };
}

/** Each person is invited on their own, so one problem does not stop the others. */
export async function inviteTeachers(db: Client, input: unknown): Promise<Outcome> {
  const parsed = teachersSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { schoolId, people } = parsed.data;
  const school = await schoolName(db, schoolId);
  const links: NonNullable<Outcome["links"]> = [];
  const refused: string[] = [];
  let invited = 0;
  for (const person of people) {
    const { url, hash } = newToken();
    const { error } = await db.rpc("rpc_create_invitation", { p_role: "teacher", p_school_id: schoolId, p_email: person.email, p_full_name: person.fullName, p_token_hash: hash });
    if (error) {
      refused.push(`${person.fullName}: ${saveFailed(error).message}`);
      continue;
    }
    invited += 1;
    const { link } = await deliver({ name: person.fullName, email: person.email, role: ROLE_META.teacher.label, schoolName: school, url });
    if (link) links.push(link);
  }
  if (!invited) return { ok: false, message: refused.join(" ") };
  return {
    ok: true,
    message: [`${invited} ${invited === 1 ? "teacher" : "teachers"} invited.`, links.length ? copyNote() : "", ...refused].filter(Boolean).join(" "),
    ...(links.length ? { links } : {}),
  };
}
