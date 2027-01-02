"use server";

import { resendInvitation } from "@/features/invitations/server";
import { sessionCan } from "@/lib/auth/guards";
import type { SessionContext } from "@/lib/auth/session";
import { save, saveFailed } from "@/lib/database/save";
import { createServerSupabaseClient } from "@/lib/database/server";
import { todayInIndia } from "@/lib/dates";
import { getEmailProvider, isEmailReady } from "@/lib/email";
import { getAppUrl } from "@/lib/env";
import { fail, saved, type SaveResult } from "@/lib/errors";
import type { Json } from "@/lib/database/database.types";
import type { Outcome } from "@/lib/outcome";
import { NOT_FOUND_MESSAGE, type LookupReply, type RegistrationView } from "./types";
import { TRAP_MESSAGE, answerSchema, approveSchema, askSchema, contactedSchema, declineSchema, lookupSchema, noteSchema, registrationSchema, submissionSchema } from "./schema";

/** Open to visitors. The database limits repeated requests, and nobody can read them back through it. */
export async function submitRegistrationAction(input: unknown): Promise<SaveResult> {
  const envelope = submissionSchema.safeParse(input);
  const details = registrationSchema(todayInIndia()).full.safeParse(input);
  if (!envelope.success || envelope.data.trap) return fail("VALIDATION", TRAP_MESSAGE);
  if (!details.success) return fail("VALIDATION", details.error.issues[0]?.message ?? "Please check the form.");
  const db = await createServerSupabaseClient();
  if (!db) return fail("UNEXPECTED", "Registration is not open yet.");
  const d = details.data;
  const { error } = await db.rpc("rpc_submit_registration", {
    p_id: envelope.data.id,
    p_details: {
      school_name: d.schoolName, board: d.board, city: d.city, state: d.state, udise_code: d.udiseCode,
      lowest_class: d.lowestClass, highest_class: d.highestClass, student_count: d.studentCount, teacher_count: d.teacherCount,
      principal_name: d.principalName, principal_email: d.principalEmail, coordinator_name: d.coordinatorName,
      coordinator_email: d.coordinatorEmail, coordinator_phone: d.coordinatorPhone, principal_agrees: d.principalAgrees,
      audit_date_1: d.auditDate1, audit_date_2: d.auditDate2, note: d.note, profile: d.profile as Json,
    },
  });
  return error ? saveFailed(error) : saved("Registration sent.");
}

/** Open to visitors. Both parts must match, and the reply holds no contact details and no office note. */
export async function checkRegistrationAction(input: unknown): Promise<LookupReply> {
  const parsed = lookupSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? NOT_FOUND_MESSAGE };
  const db = await createServerSupabaseClient();
  if (!db) return { ok: false, message: "Registration is not open yet." };
  const { data, error } = await db.rpc("rpc_registration_status", { p_reference: parsed.data.reference, p_email: parsed.data.email });
  if (error) return { ok: false, message: saveFailed(error).message };
  return data ? { ok: true, view: data as RegistrationView } : { ok: false, message: NOT_FOUND_MESSAGE };
}

export async function answerRegistrationAction(input: unknown): Promise<Outcome> {
  const parsed = answerSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Please check your answer." };
  const db = await createServerSupabaseClient();
  if (!db) return { ok: false, message: "Registration is not open yet." };
  const { error } = await db.rpc("rpc_answer_registration", { p_reference: parsed.data.reference, p_email: parsed.data.email, p_text: parsed.data.answer });
  return error ? { ok: false, message: saveFailed(error).message } : { ok: true, message: "Thank you. Your answer is sent." };
}

const allow = (s: SessionContext) => sessionCan(s, "registration.manage");
const refresh = ({ id }: { id: string }) => ["/admin", "/admin/registrations", `/admin/registrations/${id}`];

export async function addRegistrationNoteAction(input: unknown): Promise<SaveResult> {
  return save(noteSchema, input, {
    allow, refresh,
    call: (db, d) => db.rpc("rpc_add_registration_note", { p_id: d.id, p_text: d.text }),
    done: () => "Note added.",
  });
}

export async function markRegistrationContactedAction(input: unknown): Promise<SaveResult> {
  return save(contactedSchema, input, {
    allow, refresh,
    call: (db, d) => db.rpc("rpc_set_registration_status", { p_id: d.id, p_status: "contacted" }),
    done: () => "Marked as contacted.",
  });
}

export async function declineRegistrationAction(input: unknown): Promise<SaveResult> {
  return save(declineSchema, input, {
    allow, refresh,
    call: (db, d) => db.rpc("rpc_set_registration_status", { p_id: d.id, p_status: "declined", p_reason: d.reason }),
    done: () => "Registration declined.",
  });
}

/** Saves the question and emails the Coordinator a link. The email holds no question and no school details. */
export async function askRegistrationAction(input: unknown): Promise<Outcome> {
  const result = await save(askSchema, input, {
    allow, refresh,
    call: (db, d) => db.rpc("rpc_set_registration_status", { p_id: d.id, p_status: "clarification", p_reason: d.question }),
    done: () => "Question saved.",
  });
  if (!result.ok) return result;
  const { id } = askSchema.parse(input);
  const db = await createServerSupabaseClient();
  const { data: row } = (await db?.from("registration_requests").select("reference, coordinator_email, coordinator_name").eq("id", id).maybeSingle()) ?? { data: null };
  const page = `${getAppUrl()}/register/status`;
  const byHand = `Question saved. No email was sent. Ask the school to open ${page} and enter its reference${row ? `, ${row.reference}` : ""}.`;
  if (!row || !isEmailReady()) return { ok: true, message: byHand };
  const sent = await getEmailProvider().send({
    to: row.coordinator_email,
    subject: `A question about your FTSI registration ${row.reference}`,
    text: `Hello ${row.coordinator_name},\n\nFTSI has a question about your school's registration. Open this page and enter your reference ${row.reference} and this email address to answer it:\n${page}?ref=${row.reference}`,
  });
  return { ok: true, message: sent.ok ? `Question saved and emailed to ${row.coordinator_name}.` : byHand };
}

/** Approves, and sends the two prepared invitations when asked. Without email the office gets the links to copy. */
export async function approveRegistrationAction(input: unknown): Promise<Outcome> {
  const result = await save(approveSchema, input, {
    allow,
    call: (db, d) => db.rpc("rpc_approve_registration", { p_id: d.id, p_is_different_school: d.isDifferentSchool }),
    done: () => "Registration approved. The school is now in onboarding.",
    refresh: (d) => [...refresh(d), "/admin/schools", "/admin/mentors", "/admin/users"],
  });
  const { id, sendInvitations } = result.ok ? approveSchema.parse(input) : { id: "", sendInvitations: false };
  if (!result.ok || !sendInvitations) return result;
  const db = await createServerSupabaseClient();
  if (!db) return result;
  const { data: request } = await db.from("registration_requests").select("school_id").eq("id", id).maybeSingle();
  const { data: prepared } = request?.school_id
    ? await db.from("invitations").select("id").eq("school_id", request.school_id).is("sent_at", null).is("accepted_at", null).is("revoked_at", null)
    : { data: null };
  const sent: Outcome[] = [];
  for (const i of prepared ?? []) sent.push(await resendInvitation(db, { id: i.id }));
  const links = sent.flatMap((s) => s.links ?? []);
  const problems = sent.filter((s) => !s.ok).map((s) => s.message);
  return {
    ok: true,
    message: ["Registration approved.", problems.length ? `An invitation was not sent: ${problems.join(" ")} Try again under People and invitations.` : links.length ? "Copy the invitation links and share them yourself." : "The Principal and the Coordinator are invited by email."].join(" "),
    ...(links.length ? { links } : {}),
  };
}
