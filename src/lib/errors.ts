/**
 * Standard ActionResult contract specified in Blueprint Section 9.1.
 * Every server action returns this discriminated union instead of throwing
 * unhandled errors to client screens.
 */
export type ActionErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VALIDATION"
  | "CONFLICT"
  | "RULE_BLOCKED"
  | "UNEXPECTED";

export type ActionFailure = {
  ok: false;
  code: ActionErrorCode;
  message: string;
  fieldErrors?: Record<string, string[]>;
  reference?: string;
};

export type ActionSuccess<T> = {
  ok: true;
  data: T;
};

export type ActionResult<T> = ActionSuccess<T> | ActionFailure;

export function ok<T>(data: T): ActionSuccess<T> {
  return { ok: true, data };
}

export function fail(
  code: ActionErrorCode,
  message: string,
  options?: {
    fieldErrors?: Record<string, string[]>;
    reference?: string;
  },
): ActionFailure {
  return {
    ok: false,
    code,
    message,
    ...(options?.fieldErrors ? { fieldErrors: options.fieldErrors } : {}),
    ...(options?.reference ? { reference: options.reference } : {}),
  };
}

/** Result of a save. It fits both `ActionResult` and the `Outcome` that screens show. */
export type SaveResult = (ActionSuccess<null> & { message: string }) | ActionFailure;

export function saved(message: string): SaveResult {
  return { ok: true, data: null, message };
}

export function mapPgError(error: { code?: string; message?: string }): ActionFailure {
  const ref = `ERR-${Date.now().toString(36).toUpperCase()}`;
  const raw = error.message ?? "";

  if (raw.startsWith("UNAUTHENTICATED:") || error.code === "28000") {
    return fail("UNAUTHENTICATED", "Please sign in to continue.", { reference: ref });
  }
  if (raw.startsWith("FORBIDDEN:") || error.code === "42501") {
    return fail("FORBIDDEN", "You do not have permission to perform this action.", {
      reference: ref,
    });
  }
  if (raw.startsWith("NOT_FOUND:") || error.code === "P0002") {
    return fail("NOT_FOUND", "The requested record could not be found.", { reference: ref });
  }
  // Messages with a prefix were written for people. Anything else is database wording.
  if (raw.startsWith("VALIDATION:")) {
    return fail("VALIDATION", raw.replace(/^VALIDATION:\s*/, ""), { reference: ref });
  }
  if (raw.startsWith("CONFLICT:")) {
    return fail("CONFLICT", raw.replace(/^CONFLICT:\s*/, ""), { reference: ref });
  }
  if (raw.startsWith("RULE_BLOCKED:")) {
    return fail("RULE_BLOCKED", raw.replace(/^RULE_BLOCKED:\s*/, ""), { reference: ref });
  }
  if (error.code === "22P02" || error.code === "22003" || error.code === "22007" || error.code === "22008") {
    return fail("VALIDATION", "Some details are missing or not valid. Check the form and try again.", { reference: ref });
  }
  if (error.code === "23514") {
    return fail("RULE_BLOCKED", "This action is blocked by a programme rule.", { reference: ref });
  }
  if (error.code === "23505") {
    return fail("CONFLICT", "A matching record already exists.", { reference: ref });
  }

  return fail(
    "UNEXPECTED",
    "Something went wrong while saving. Please try again or quote the reference number.",
    { reference: ref },
  );
}
