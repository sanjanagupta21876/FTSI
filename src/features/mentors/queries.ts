import "server-only";
import { currentMentors, namesOf } from "@/features/schools/queries";
import { rows } from "@/lib/database/save";
import { createServerSupabaseClient } from "@/lib/database/server";
import { todayInIndia } from "@/lib/dates";
import type { MentorBoard, Person } from "./types";

async function client() {
  const db = await createServerSupabaseClient();
  if (!db) throw new Error("Supabase is not configured.");
  return db;
}

/** Everyone who holds an active mentor role. Readable by Merapath oversight only. */
export async function listMentors(): Promise<Person[]> {
  const db = await client();
  const today = todayInIndia();
  const roles = rows(await db.from("internal_roles").select("user_id").eq("role", "mentor").eq("is_active", true).or(`ends_on.is.null,ends_on.gte.${today}`));
  if (!roles.length) return [];
  const people = rows(await db.from("profiles").select("id, full_name").in("id", roles.map((r) => r.user_id)).eq("is_active", true).order("full_name"));
  return people.map((p) => ({ id: p.id, name: p.full_name }));
}

export async function getMentorBoard(): Promise<MentorBoard> {
  const db = await client();
  const [schools, sessions, current, proposals, mentors] = await Promise.all([
    db.from("schools").select("id, name, status").neq("status", "closed").order("name").then(rows),
    db.from("academic_sessions").select("school_id, ends_on").eq("status", "active").then(rows),
    currentMentors(db),
    db.from("mentor_assignments").select("id, school_id, mentor_id, starts_on, handover_note").eq("status", "proposed").order("created_at").then(rows),
    listMentors(),
  ]);
  const name = await namesOf(db, [...current, ...proposals].map((a) => a.mentor_id));
  return {
    schools: schools.map((s) => {
      const active = current.find((a) => a.school_id === s.id);
      return {
        id: s.id, name: s.name,
        sessionEndsOn: sessions.find((x) => x.school_id === s.id)?.ends_on ?? null,
        mentor: active ? { id: active.mentor_id, name: name(active.mentor_id) ?? "Mentor", since: active.starts_on } : null,
        hasProposal: proposals.some((p) => p.school_id === s.id),
      };
    }),
    proposals: proposals.map((p) => ({
      id: p.id, schoolName: schools.find((s) => s.id === p.school_id)?.name ?? "School",
      mentorName: name(p.mentor_id) ?? "Mentor", startsOn: p.starts_on, note: p.handover_note ?? "",
    })),
    mentors,
  };
}
