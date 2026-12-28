"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/database/server";
import { fail, mapPgError, ok, type ActionResult } from "@/lib/errors";

const markReadSchema = z.object({
  notificationId: z.string().uuid(),
});

export async function markNotificationReadAction(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const parsed = markReadSchema.safeParse(input);
  if (!parsed.success) {
    return fail("VALIDATION", "Invalid notification reference.");
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return fail("UNEXPECTED", "Database connection is not configured yet.");
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase as any).rpc("rpc_mark_notification_read", {
    p_notification_id: parsed.data.notificationId,
  });

  if (error) {
    return mapPgError(error);
  }

  revalidatePath("/notifications");
  return ok({ id: parsed.data.notificationId });
}
