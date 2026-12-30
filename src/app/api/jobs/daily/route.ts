import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { sendDigests } from "@/features/notifications/digest";
import { createServiceRoleClient } from "@/lib/database/admin";
import { getEmailProvider, isEmailReady } from "@/lib/email";
import { getAppUrl } from "@/lib/env";
import { logServerError } from "@/lib/logging";

export const maxDuration = 300;
const BATCH = 50;
/** The email service accepts two messages a second. */
const PAUSE_MS = 550;

function permitted(request: Request, secret: string): boolean {
  const provided = request.headers.get("x-cron-secret")?.trim() ?? request.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim() ?? "";
  const hash = (value: string) => crypto.createHash("sha256").update(value).digest();
  return crypto.timingSafeEqual(hash(provided), hash(secret));
}

/**
 * The daily job, at 07:00 India time. It opens reports, ends expired roles, adds repeating tasks, writes
 * reminders and then sends one summary email to each person who wants it. Running it twice changes nothing.
 * docs/operations/daily-job.md explains how to schedule it.
 */
async function run(request: Request) {
  const secret = process.env.CRON_JOB_SECRET?.trim() || process.env.CRON_SECRET?.trim();
  if (!secret) return NextResponse.json({ ok: false, message: "CRON_JOB_SECRET is not configured." }, { status: 503 });
  if (!permitted(request, secret)) return NextResponse.json({ ok: false, message: "Unauthorized." }, { status: 401 });

  const started = Date.now();
  try {
    const db = createServiceRoleClient();
    const { data: records, error } = await db.rpc("rpc_run_daily", {});
    if (error) throw new Error(error.message);
    const failed = (records as { failedSchools?: string[] } | null)?.failedSchools ?? [];
    if (failed.length) logServerError("daily job", `schools not finished: ${failed.join(", ")}`);

    // Without an email service nothing is claimed, so nobody loses a summary.
    const provider = getEmailProvider();
    const email = isEmailReady()
      ? await sendDigests({
          claim: async () => {
            const claimed = await db.rpc("rpc_claim_digests", { p_limit: BATCH });
            if (claimed.error) throw new Error(claimed.error.message);
            return claimed.data;
          },
          release: async (ids) => {
            const released = await db.rpc("rpc_release_digest", { p_ids: ids });
            if (released.error) logServerError("daily job", released.error.message);
          },
          send: async (message) => {
            const [sent] = await Promise.all([provider.send(message), new Promise((done) => setTimeout(done, PAUSE_MS))]);
            if (!sent.ok) logServerError("daily email", sent.error ?? "unknown");
            return sent;
          },
          mayContinue: () => Date.now() - started < 240_000,
        }, getAppUrl())
      : "not set up";
    return NextResponse.json({ ok: failed.length === 0, records, email }, { status: failed.length ? 500 : 200 });
  } catch (error) {
    return NextResponse.json({ ok: false, message: `The daily job stopped. Reference ${logServerError("daily job", error)}.` }, { status: 500 });
  }
}

export const POST = run;
/** Vercel Cron sends GET with the secret in the Authorization header. */
export const GET = run;
