"use server";

import { sessionCan } from "@/lib/auth/guards";
import type { SessionContext } from "@/lib/auth/session";
import { save } from "@/lib/database/save";
import type { SaveResult } from "@/lib/errors";
import { addClassSchema, clubSchema, pillarLeadSchema, removeClassSchema } from "./schema";

type Scoped = { schoolId: string };
const pages = ({ schoolId }: Scoped) => [`/school/${schoolId}/team`, `/admin/schools/${schoolId}`];
const manage = (s: SessionContext, { schoolId }: Scoped) => sessionCan(s, "team.manage", schoolId);
/** Operations may also enter classes while a school is being set up. */
const manageClasses = (s: SessionContext, d: Scoped) => manage(s, d) || sessionCan(s, "school.onboard");

export async function addClassAction(input: unknown): Promise<SaveResult> {
  return save(addClassSchema, input, {
    allow: manageClasses,
    call: (db, d) => db.rpc("rpc_add_class_section", { p_school_id: d.schoolId, p_grade: d.grade, p_section: d.section, p_girls: d.girls, p_boys: d.boys }),
    done: (d) => `Grade ${d.grade}${d.section} added.`,
    refresh: pages,
  });
}

export async function removeClassAction(input: unknown): Promise<SaveResult> {
  return save(removeClassSchema, input, {
    allow: manageClasses,
    call: (db, d) => db.rpc("rpc_remove_class_section", { p_school_id: d.schoolId, p_id: d.id }),
    done: () => "Class section removed.",
    refresh: pages,
  });
}

export async function setPillarLeadAction(input: unknown): Promise<SaveResult> {
  return save(pillarLeadSchema, input, {
    allow: manage,
    call: (db, d) => db.rpc("rpc_set_pillar_lead", { p_school_id: d.schoolId, p_pillar_number: d.pillarNumber, ...(d.userId ? { p_user_id: d.userId } : {}) }),
    done: (d) => (d.userId ? "Pillar lead saved." : "Pillar lead removed."),
    refresh: pages,
  });
}

export async function saveClubAction(input: unknown): Promise<SaveResult> {
  return save(clubSchema, input, {
    allow: manage,
    call: (db, d) => db.rpc("rpc_save_club", { p_school_id: d.schoolId, p_id: d.id, p_name: d.name, p_champion_id: d.championId, p_meeting_day: d.meetingDay }),
    done: (d) => (d.id ? "Club saved." : "Club added."),
    refresh: pages,
  });
}
