"use server";

import { sessionCan } from "@/lib/auth/guards";
import type { SessionContext } from "@/lib/auth/session";
import { save, saveFailed } from "@/lib/database/save";
import { createServerSupabaseClient } from "@/lib/database/server";
import { todayInIndia } from "@/lib/dates";
import { fail, saved, type SaveResult } from "@/lib/errors";
import { TRAP_MESSAGE, approveSchema, contactedSchema, declineSchema, noteSchema, registrationSchema, submissionSchema } from "./schema";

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
      audit_date_1: d.auditDate1, audit_date_2: d.auditDate2, note: d.note,
    },
  });
  return error ? saveFailed(error) : saved("Registration sent.");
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

export async function approveRegistrationAction(input: unknown): Promise<SaveResult> {
  return save(approveSchema, input, {
    allow,
    call: (db, d) => db.rpc("rpc_approve_registration", { p_id: d.id, p_is_different_school: d.isDifferentSchool }),
    done: () => "Registration approved. The school is now in onboarding.",
    refresh: (d) => [...refresh(d), "/admin/schools", "/admin/mentors"],
  });
}
