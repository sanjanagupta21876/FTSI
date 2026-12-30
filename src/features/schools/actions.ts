"use server";

import { sessionCan } from "@/lib/auth/guards";
import { save } from "@/lib/database/save";
import type { SaveResult } from "@/lib/errors";
import { sessionLabel } from "@/lib/programme-year";
import { createSchoolSchema, schoolIdSchema, sessionSchema, setupItemSchema, statusSchema, updateSchoolSchema } from "./schema";

const pages = ({ schoolId }: { schoolId: string }) => ["/admin", "/admin/schools", `/admin/schools/${schoolId}`, `/school/${schoolId}`];

export async function createSchoolAction(input: unknown): Promise<SaveResult> {
  return save(createSchoolSchema, input, {
    allow: (s) => sessionCan(s, "school.create"),
    call: (db, d) =>
      db.rpc("rpc_register_school", { p_id: d.id, p_name: d.name, p_board: d.board, p_city: d.city, p_state: d.state, p_udise_code: d.udiseCode, p_teacher_count: d.teacherCount }),
    done: (d) => `${d.name} registered. Complete its setup items to activate it.`,
    refresh: () => ["/admin", "/admin/schools", "/admin/mentors"],
  });
}

export async function updateSchoolAction(input: unknown): Promise<SaveResult> {
  return save(updateSchoolSchema, input, {
    allow: (s) => sessionCan(s, "school.edit"),
    call: (db, d) =>
      db.rpc("rpc_update_school", { p_school_id: d.schoolId, p_name: d.name, p_board: d.board, p_city: d.city, p_state: d.state, p_teacher_count: d.teacherCount }),
    done: () => "School details saved.",
    refresh: pages,
  });
}

export async function setSessionAction(input: unknown): Promise<SaveResult> {
  return save(sessionSchema, input, {
    allow: (s) => sessionCan(s, "school.onboard"),
    call: (db, d) => db.rpc("rpc_set_academic_session", { p_school_id: d.schoolId, p_start_year: d.startYear }),
    done: (d) => `Academic session ${sessionLabel(d.startYear)} saved.`,
    refresh: pages,
  });
}

export async function setSetupItemAction(input: unknown): Promise<SaveResult> {
  return save(setupItemSchema, input, {
    allow: (s) => sessionCan(s, "school.onboard"),
    call: (db, d) => db.rpc("rpc_set_onboarding_item", { p_item_id: d.itemId, p_done: d.done }),
    done: (d) => (d.done ? "Setup item completed." : "Setup item reopened."),
    refresh: pages,
  });
}

export async function activateSchoolAction(input: unknown): Promise<SaveResult> {
  return save(schoolIdSchema, input, {
    allow: (s) => sessionCan(s, "school.activate"),
    call: (db, d) => db.rpc("rpc_activate_school", { p_school_id: d.schoolId }),
    done: () => "The school is now active.",
    refresh: pages,
  });
}

export async function setStatusAction(input: unknown): Promise<SaveResult> {
  return save(statusSchema, input, {
    allow: (s) => sessionCan(s, "school.edit"),
    call: (db, d) => db.rpc("rpc_set_school_status", { p_school_id: d.schoolId, p_status: d.status, p_reason: d.reason }),
    done: (d) => (d.status === "paused" ? "School paused. Its records are now read-only." : "School reactivated."),
    refresh: pages,
  });
}
