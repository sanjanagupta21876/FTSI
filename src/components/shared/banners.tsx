import { Database, Info } from "lucide-react";
import { MESSAGES } from "@/lib/messages";

export function ConfigBanner() {
  return (
    <div
      role="status"
      className="mb-6 flex items-start gap-3 rounded-lg border border-attention/30 bg-attention-soft px-4 py-3 text-sm text-ink"
    >
      <Database className="mt-0.5 h-4 w-4 shrink-0 text-attention" aria-hidden />
      <div className="space-y-0.5">
        <p className="font-medium">{MESSAGES.states.supabaseUnconfiguredTitle}</p>
        <p className="text-xs text-ink-muted leading-relaxed">
          {MESSAGES.states.supabaseUnconfiguredBody}
        </p>
      </div>
    </div>
  );
}

export function PrivacyHint({ text = MESSAGES.privacy.freeTextHint }: { text?: string }) {
  return (
    <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-muted">
      <Info className="h-3.5 w-3.5 shrink-0 text-ink-subtle" aria-hidden />
      <span>{text}</span>
    </p>
  );
}
