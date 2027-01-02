import "server-only";
import { namesOf } from "@/features/schools/queries";
import { rows } from "@/lib/database/save";
import { createServerSupabaseClient } from "@/lib/database/server";
import { findDuplicates } from "./duplicates";
import type { Registration, SchoolProfile } from "./types";

/** Empty for a school that registered before these questions, or that the office added. */
export const profileOf = (value: object): SchoolProfile | null => ("survey" in value ? (value as SchoolProfile) : null);

async function load() {
  const db = await createServerSupabaseClient();
  if (!db) throw new Error("Supabase is not configured.");
  const requests = rows(await db.from("registration_requests").select("*").order("created_at", { ascending: false }));
  const name = await namesOf(db, requests.flatMap((r) => [r.decided_by, ...r.office_notes.map((n) => n.by), ...r.history.map((h) => h.by)]));
  const list = requests.map((r): Registration => ({
    id: r.id, reference: r.reference, status: r.status, sentAt: r.created_at,
    schoolName: r.school_name, board: r.board, city: r.city, state: r.state, udiseCode: r.udise_code ?? "",
    lowestClass: r.lowest_class, highestClass: r.highest_class, studentCount: r.student_count, teacherCount: r.teacher_count,
    principalName: r.principal_name, principalEmail: r.principal_email, coordinatorName: r.coordinator_name,
    coordinatorEmail: r.coordinator_email, coordinatorPhone: r.coordinator_phone, principalAgrees: r.principal_agrees,
    auditDate1: r.audit_date_1, auditDate2: r.audit_date_2, note: r.note ?? "", profile: profileOf(r.profile),
    // The school has no account, so its answer is shown under its own name.
    history: r.history.map((h) => ({ ...h, by: h.kind === "answer" ? null : name(h.by) ?? "FTSI office" })),
    notes: r.office_notes.map((n) => ({ at: n.at, by: name(n.by) ?? "FTSI office", text: n.text })),
    declineReason: r.decline_reason, decidedBy: name(r.decided_by), decidedAt: r.decided_at, schoolId: r.school_id,
  }));
  return { db, list };
}

export async function listRegistrations(): Promise<Registration[]> {
  return (await load()).list;
}

export async function getRegistration(id: string) {
  const { db, list } = await load();
  const request = list.find((r) => r.id === id);
  if (!request) return null;
  const schools = rows(await db.from("schools").select("id, name, city, udise_code")).map((s) => ({ id: s.id, name: s.name, city: s.city, code: s.udise_code ?? "" }));
  return { request, duplicates: findDuplicates(request, schools, list) };
}

/** Set in the settings table under public_site. Null hides the video on the home page. */
export async function getPublicVideoUrl(): Promise<string | null> {
  const db = await createServerSupabaseClient();
  const { data } = (await db?.rpc("rpc_public_video_url")) ?? { data: null };
  return typeof data === "string" && URL.canParse(data) && data.startsWith("https://") ? data : null;
}
