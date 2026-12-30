"use server";

import { sessionCan } from "@/lib/auth/guards";
import { save } from "@/lib/database/save";
import type { SaveResult } from "@/lib/errors";
import { decideMentorSchema, proposeMentorSchema } from "./schema";

export async function proposeMentorAction(input: unknown): Promise<SaveResult> {
  return save(proposeMentorSchema, input, {
    allow: (s) => sessionCan(s, "mentor.propose"),
    call: (db, d) => db.rpc("rpc_propose_mentor", { p_school_id: d.schoolId, p_mentor_id: d.mentorId, p_starts_on: d.startsOn, p_note: d.note }),
    done: () => "Proposal sent to the Programme Director.",
    refresh: (d) => ["/admin/mentors", `/admin/schools/${d.schoolId}`],
  });
}

export async function decideMentorAction(input: unknown): Promise<SaveResult> {
  return save(decideMentorSchema, input, {
    allow: (s) => sessionCan(s, "mentor.decide"),
    call: (db, d) => db.rpc("rpc_decide_mentor", { p_id: d.id, p_approve: d.approve }),
    done: (d) => (d.approve ? "Mentor approved." : "Proposal declined."),
    refresh: () => ["/admin/mentors", "/admin/schools"],
  });
}
