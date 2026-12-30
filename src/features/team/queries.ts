import "server-only";
import { currentMentors, namesOf } from "@/features/schools/queries";
import type { SchoolStatus } from "@/lib/constants/pillars";
import { rows } from "@/lib/database/save";
import { createServerSupabaseClient } from "@/lib/database/server";
import type { SchoolTeamView } from "./types";

export async function getSchoolTeam(schoolId: string): Promise<{ status: SchoolStatus; team: SchoolTeamView } | null> {
  const db = await createServerSupabaseClient();
  if (!db) throw new Error("Supabase is not configured.");
  const [schools, sessions, members, mentors, pillars] = await Promise.all([
    db.from("schools").select("status").eq("id", schoolId).then(rows),
    db.from("academic_sessions").select("id").eq("school_id", schoolId).eq("status", "active").then(rows),
    db.from("school_memberships").select("id, user_id, role").eq("school_id", schoolId).eq("status", "active").order("starts_on").then(rows),
    currentMentors(db),
    db.from("pillars").select("id, number").then(rows),
  ]);
  if (!schools[0]) return null;
  const sessionId = sessions[0]?.id;
  const [leads, clubs, classes] = sessionId
    ? await Promise.all([
        db.from("pillar_leads").select("pillar_id, user_id").eq("session_id", sessionId).then(rows),
        db.from("club_chapters").select("*").eq("session_id", sessionId).order("name").then(rows),
        db.from("class_sections").select("*").eq("session_id", sessionId).order("grade").order("section").then(rows),
      ])
    : [[], [], []];
  const mentorId = mentors.find((m) => m.school_id === schoolId)?.mentor_id;
  const name = await namesOf(db, [mentorId, ...members.map((m) => m.user_id), ...leads.map((l) => l.user_id), ...clubs.map((c) => c.teacher_champion_id)]);

  return {
    status: schools[0].status,
    team: {
      schoolId,
      mentorName: name(mentorId),
      people: members.map((m) => ({ key: m.id, id: m.user_id, name: name(m.user_id) ?? "Team member", role: m.role })),
      leads: Object.fromEntries(
        pillars.map((p) => {
          const userId = leads.find((l) => l.pillar_id === p.id)?.user_id;
          return [p.number, userId ? { id: userId, name: name(userId) ?? "Team member" } : undefined];
        }),
      ),
      clubs: clubs.map((c) => ({ id: c.id, name: c.name, championId: c.teacher_champion_id ?? "", championName: name(c.teacher_champion_id) ?? "Not assigned", meetingDay: c.meeting_day ?? "" })),
      classes: classes.map((c) => ({ id: c.id, grade: c.grade, section: c.section, girls: c.girls_count, boys: c.boys_count })),
    },
  };
}
