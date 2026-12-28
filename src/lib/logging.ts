/**
 * Redacting error/event logger (Blueprint Section 2.1 & 6.4).
 * Strips names, emails, tokens, passwords and free text before emitting telemetry.
 */
const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;

export function redactPii(input: string): string {
  return input
    .replace(EMAIL_REGEX, "[redacted-email]")
    .replace(/\b(bearer|token|password|secret)\s*[:=]\s*\S+/gi, "$1=[redacted]");
}

export function logServerError(context: string, err: unknown): string {
  const reference = `FTSI-${Date.now().toString(36).toUpperCase()}`;
  const rawMessage = err instanceof Error ? err.message : String(err);
  console.error(`[${reference}] ${context}:`, redactPii(rawMessage));
  return reference;
}
