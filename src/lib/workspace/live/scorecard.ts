import "server-only";
import { z } from "zod";
import { liveSnapshot } from "@/features/scorecards/scorecard";
import { getSessionContext } from "@/lib/auth/session";
import { createServiceRoleClient } from "@/lib/database/admin";
import type { Json } from "@/lib/database/database.types";
import { saveFailed } from "@/lib/database/save";
import { logServerError } from "@/lib/logging";
import type { Outcome } from "@/lib/outcome";
import { QUARTERS } from "@/lib/programme-year";
import { loadWorkspace } from "./load";

const schema = z.object({ schoolId: z.uuid(), period: z.enum(QUARTERS) });

/**
 * Freezes a scorecard. The figures are worked out here from the records the Coordinator can read, with
 * the same calculation the screen uses, and never come from the browser. The database then checks the
 * person, the school and every rule before it stores them.
 */
export async function prepareScorecard(_db: unknown, input: unknown): Promise<Outcome> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Please check the form." };
  const session = await getSessionContext();
  const { schoolId, period } = parsed.data;
  if (!session?.schoolMemberships.some((m) => m.schoolId === schoolId && m.role === "coordinator")) return { ok: false, message: "Your role cannot do this." };

  let service: ReturnType<typeof createServiceRoleClient>;
  try {
    service = createServiceRoleClient();
  } catch {
    logServerError("prepare scorecard", "service role key missing");
    return { ok: false, message: "Scorecards cannot be saved yet. FTSI must finish the server settings." };
  }
  const { state } = await loadWorkspace(session, { userId: session.userId, role: "coordinator", schoolId }, schoolId);
  const { data, error } = await service.rpc("rpc_store_scorecard", { p_actor: session.userId, p: { schoolId, period, snapshot: liveSnapshot(state, schoolId, period) } as unknown as Json });
  return error ? { ok: false, message: saveFailed(error).message } : { ok: true, message: data };
}
