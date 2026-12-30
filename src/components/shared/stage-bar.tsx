import { Check } from "lucide-react";
import { IMPLEMENTATION_STAGES, type StageKey } from "@/lib/constants/pillars";
import { cn } from "@/lib/utils";

export type StageBarItem = { key: StageKey; status: "done" | "current" | "upcoming"; detail: string };

/** The eight stages as one line. The full list opens only when someone wants it. */
export function StageBar({ stages }: { stages: StageBarItem[] }) {
  const at = stages.findIndex((s) => s.status === "current");
  const meta = IMPLEMENTATION_STAGES[at];
  return (
    <section aria-label="Stage of the year" className="rounded-lg border border-border bg-surface px-4 py-3.5 sm:px-5">
      <div className="flex gap-1" aria-hidden>
        {stages.map((s) => <span key={s.key} className={cn("h-1.5 flex-1 rounded-full", s.status === "done" ? "bg-primary" : s.status === "current" ? "bg-accent" : "bg-surface-muted")} />)}
      </div>
      <p className="mt-2.5 text-sm text-ink">
        {meta ? <><span className="font-semibold">Stage {at + 1} of 8: {meta.name}.</span> <span className="text-ink-muted">Move on when {meta.moveOn}.</span></> : <span className="font-semibold">All eight stages are complete.</span>}
      </p>
      <details className="mt-1">
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm font-medium text-primary sm:min-h-0">See all stages</summary>
        <ol className="mt-2 grid gap-x-6 gap-y-2 sm:grid-cols-2">
          {stages.map((s, i) => (
            <li key={s.key} aria-current={s.status === "current" ? "step" : undefined} className="flex items-baseline gap-2 text-sm">
              <span className="w-5 shrink-0 text-right tabular-nums text-ink-muted">{i + 1}.</span>
              <span className="text-ink">{IMPLEMENTATION_STAGES[i]?.name}</span>
              <span className="text-xs text-ink-muted">{s.detail}</span>
              {s.status === "done" && <Check className="h-4 w-4 shrink-0 self-center text-success" aria-label="Complete" />}
            </li>
          ))}
        </ol>
      </details>
    </section>
  );
}
