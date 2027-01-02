import "server-only";
import { sessionCan } from "@/lib/auth/guards";
import type { SessionContext } from "@/lib/auth/session";
import { rows } from "@/lib/database/save";
import { createServerSupabaseClient } from "@/lib/database/server";
import { profileOf } from "@/features/registrations/queries";
import { todayInIndia } from "@/lib/dates";
import { stageName } from "./stages";
import type { SchoolDetail, SchoolPermissions, SchoolRow } from "./types";

async function client() {
  const db = await createServerSupabaseClient();
  if (!db) throw new Error("Supabase is not configured.");
  return db;
}
type Client = Awaited<ReturnType<typeof client>>;

/** Names of the given people, as far as the signed-in person may read them. */
export async function namesOf(db: Client, ids: Array<string | null | undefined>): Promise<(id: string | null | undefined) => string | null> {
  const wanted = [...new Set(ids.filter((id): id is string => !!id))];
  if (!wanted.length) return () => null;
  const found = new Map(rows(await db.from("profiles").select("id, full_name").in("id", wanted)).map((p) => [p.id, p.full_name]));
  return (id) => (id ? found.get(id) ?? null : null);
}

/** Active assignments that cover today. */
export async function currentMentors(db: Client) {
  const today = todayInIndia();
  return rows(
    await db.from("mentor_assignments").select("id, school_id, mentor_id, starts_on").eq("status", "active").lte("starts_on", today).or(`ends_on.is.null,ends_on.gte.${today}`),
  );
}

export function schoolPermissions(session: SessionContext): SchoolPermissions {
  return {
    create: sessionCan(session, "school.create"),
    edit: sessionCan(session, "school.edit"),
    onboard: sessionCan(session, "school.onboard"),
    activate: sessionCan(session, "school.activate"),
    propose: sessionCan(session, "mentor.propose"),
    invite: sessionCan(session, "invitation.manage"),
  };
}

export async function listSchools(): Promise<SchoolRow[]> {
  const db = await client();
  const [schools, stages, mentors] = await Promise.all([
    db.from("schools").select("id, name, board, city, state, status").order("name").then(rows),
    db.from("school_stage_facts").select("*").then(rows),
    currentMentors(db),
  ]);
  const name = await namesOf(db, mentors.map((m) => m.mentor_id));
  return schools.map((s) => {
    const facts = stages.find((f) => f.school_id === s.id);
    return {
      ...s,
      stage: stageName((key) => facts?.[key] === true),
      mentorName: name(mentors.find((m) => m.school_id === s.id)?.mentor_id),
      // Live scores arrive with the year plan and reports.
      progress: null,
    };
  });
}

/** Plain wording for the change log. */
const CHANGES: Record<string, string> = {
  "school.created": "School registered.",
  "registration.approved": "Registration approved.",
  "mou.prepared": "MOU draft prepared.",
  "mou.updated": "MOU draft updated.",
  "mou.sent": "MOU sent to the Principal.",
  "mou.agreed": "The Principal agreed to the MOU.",
  "mou.change_requested": "The Principal asked for a change to the MOU.",
  "mou.school_copy_added": "The school added its signed MOU copy.",
  "mou.signed": "MOU signed by both sides.",
  "mou.cancelled": "MOU cancelled.",
  "induction.finished": "A team member finished the induction.",
  "orientation.planned": "Live session planned.",
  "orientation.updated": "Live session changed.",
  "orientation.cancelled": "Live session cancelled.",
  "orientation.recorded": "Live session attendance recorded.",
  "school.updated": "School details updated.",
  "school.activated": "School activated.",
  "school.paused": "School paused.",
  "school.reactivated": "School reactivated.",
  "session.updated": "Academic session set.",
  "onboarding.updated": "Setup item updated.",
  "class_section.added": "Class section added.",
  "class_section.removed": "Class section removed.",
  "pillar_lead.updated": "Pillar lead changed.",
  "club.added": "Club added.",
  "club.updated": "Club updated.",
  "mentor.proposed": "Mentor proposed.",
  "mentor.approved": "Mentor approved.",
  "mentor.declined": "Mentor proposal declined.",
  "membership.ended": "Team membership ended.",
};

/** Null when the school does not exist or is outside this person's access. Both look the same. */
export async function getSchool(id: string, session: SessionContext): Promise<SchoolDetail | null> {
  const db = await client();
  const { data: school, error } = await db.from("schools").select("*").eq("id", id).maybeSingle();
  // 22P02: the address does not hold a valid id.
  if (error && error.code !== "22P02") rows({ data: null, error });
  if (!school) return null;

  const mayReadLog = session.internalRoles.some((r) => r === "admin" || r === "programme");
  const [sessions, setup, mentors, proposals, team, log] = await Promise.all([
    db.from("academic_sessions").select("*").eq("school_id", id).eq("status", "active").then(rows),
    db.from("onboarding_items").select("*").eq("school_id", id).then(rows),
    currentMentors(db),
    db.from("mentor_assignments").select("mentor_id").eq("school_id", id).eq("status", "proposed").then(rows),
    db.from("school_memberships").select("id, user_id, role, starts_on, status").eq("school_id", id).order("starts_on").then(rows),
    mayReadLog ? db.from("audit_log").select("id, actor_id, action, at").eq("school_id", id).order("at", { ascending: false }).limit(200).then(rows) : null,
  ]);
  const current = sessions[0];
  const classes = current
    ? rows(await db.from("class_sections").select("*").eq("session_id", current.id).order("grade").order("section"))
    : [];
  const mentorId = mentors.find((m) => m.school_id === id)?.mentor_id;
  const name = await namesOf(db, [mentorId, proposals[0]?.mentor_id, ...setup.map((i) => i.completed_by), ...team.map((t) => t.user_id), ...(log ?? []).map((l) => l.actor_id)]);
  const order = ["agreement_signed", "principal_assigned", "coordinator_assigned", "session_opened", "classes_added", "mentor_assigned", "launch_date_set", "policy_acknowledged"];

  return {
    id: school.id, name: school.name, board: school.board, city: school.city, state: school.state,
    code: school.udise_code ?? "", status: school.status, registeredOn: school.registered_on,
    teacherCount: current?.teacher_count ?? 0, studentCount: current?.student_count ?? 0,
    session: current ? { label: current.label, startsOn: current.starts_on, endsOn: current.ends_on } : null,
    profile: profileOf(school.profile),
    setup: setup
      .sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key))
      .map((i) => ({
        id: i.id, key: i.key, label: i.label, isMandatory: i.is_mandatory, isDone: i.status === "completed",
        doneBy: name(i.completed_by) ?? "Verified by the system", doneOn: i.completed_at,
      })),
    classes: classes.map((c) => ({ id: c.id, grade: c.grade, section: c.section, girls: c.girls_count, boys: c.boys_count })),
    mentor: mentorId ? { id: mentorId, name: name(mentorId) ?? "Mentor" } : null,
    proposedMentorName: proposals[0] ? name(proposals[0].mentor_id) ?? "A mentor" : null,
    team: team.map((t) => ({ id: t.id, name: name(t.user_id) ?? "Team member", role: t.role, since: t.starts_on, status: t.status })),
    progress: null,
    history: log && log.map((l) => ({ id: l.id, at: l.at, person: name(l.actor_id) ?? "System", summary: CHANGES[l.action] ?? l.action })),
  };
}
