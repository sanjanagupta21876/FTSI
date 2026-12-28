"use client";

import { AlertCircle, CheckCircle2 } from "lucide-react";

export function InlineFeedback({
  feedback,
  onDismiss,
}: {
  feedback: { ok: boolean; message: string } | null;
  onDismiss?: () => void;
}) {
  if (!feedback) return null;

  return (
    <div
      role={feedback.ok ? "status" : "alert"}
      className={`flex items-start justify-between gap-3 rounded-md border px-3.5 py-2.5 text-sm ${
        feedback.ok
          ? "border-success/25 bg-success-soft text-success"
          : "border-danger/25 bg-danger-soft text-danger"
      }`}
    >
      <div className="flex items-start gap-2">
        {feedback.ok ? (
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        ) : (
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        )}
        <span className="text-ink">{feedback.message}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="text-xs font-medium text-ink-muted hover:text-ink shrink-0"
        >
          Dismiss
        </button>
      )}
    </div>
  );
}
