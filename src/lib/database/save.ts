import "server-only";
import { revalidatePath } from "next/cache";
import type { z } from "zod";
import { getSessionContext, type SessionContext } from "@/lib/auth/session";
import { fail, mapPgError, saved, type SaveResult } from "@/lib/errors";
import { logServerError } from "@/lib/logging";
import { createServerSupabaseClient } from "./server";

type Client = NonNullable<Awaited<ReturnType<typeof createServerSupabaseClient>>>;

/**
 * The steps every live save shares: validate, check the person's role, call one protected database
 * function, then refresh the pages that show the record. The database checks the role again.
 */
export async function save<S extends z.ZodType>(
  schema: S,
  input: unknown,
  step: {
    allow: (session: SessionContext, data: z.output<S>) => boolean;
    call: (db: Client, data: z.output<S>) => PromiseLike<{ error: { code?: string; message: string } | null }>;
    done: (data: z.output<S>) => string;
    refresh: (data: z.output<S>) => string[];
  },
): Promise<SaveResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return fail("VALIDATION", parsed.error.issues[0]?.message ?? "Please check the form.");

  const db = await createServerSupabaseClient();
  if (!db) return fail("UNEXPECTED", "Database connection is not configured yet.");
  const session = await getSessionContext();
  if (!session) return fail("UNAUTHENTICATED", "Your sign-in has ended. Sign in again to continue.");
  if (!step.allow(session, parsed.data)) return fail("FORBIDDEN", "Your role cannot do this.");

  const { error } = await step.call(db, parsed.data);
  if (error) return saveFailed(error);
  step.refresh(parsed.data).forEach((path) => revalidatePath(path));
  return saved(step.done(parsed.data));
}

/** Plain wording for a refused save. Unexpected errors are logged under a reference the person can quote. */
export function saveFailed(error: { code?: string; message: string }): SaveResult {
  const failure = mapPgError(error);
  if (failure.code !== "UNEXPECTED") return failure;
  const reference = logServerError("save", error.message);
  return { ...failure, reference, message: `Something went wrong, so this was not saved. Please try again. If it happens again, quote ${reference}.` };
}

/** Read helper: a failed read must show the error page, never an empty list. */
export function rows<T extends object>(result: { data: T | null; error: { message: string } | null }): T {
  if (result.error || result.data === null) {
    throw new Error(`Could not load this page (${logServerError("read", result.error?.message ?? "no data")}).`);
  }
  return result.data;
}
