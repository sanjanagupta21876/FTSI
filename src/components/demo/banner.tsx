"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Compass, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { formatDisplayDate } from "@/lib/dates";
import { DEMO_TODAY } from "@/lib/demo/clock";
import { homePath, listPersonas, personaId } from "@/lib/demo/selectors";
import { useDemo } from "@/lib/demo/store";
import { announce } from "@/components/shared/kit";

/** Always visible in Demo Mode, so sample data is never mistaken for a real school. */
export function DemoBanner() {
  const { state, isReady, session, enter, reset } = useDemo();
  const router = useRouter();
  const personas = isReady ? listPersonas(state) : [];
  const groups = [...new Set(personas.map((p) => p.group))];

  return (
    <div role="region" aria-label="Demonstration controls" className="no-print sticky top-0 z-40 flex h-[var(--banner-height)] items-center justify-between gap-2 border-b border-attention/30 bg-attention-soft px-3 text-xs text-ink sm:px-5">
      <p className="flex min-w-0 items-center gap-2">
        <strong className="shrink-0 rounded bg-attention px-1.5 py-0.5 font-semibold text-white">Demo</strong>
        <span className="hidden truncate text-ink-muted md:inline">Fictional data, saved in this browser only. Demo date {formatDisplayDate(DEMO_TODAY)}.</span>
      </p>
      <div className="flex min-w-0 items-center gap-1.5">
        <select
          aria-label="Switch demo account"
          value={session ? personaId(session) : ""}
          onChange={(e) => {
            const next = personas.find((p) => p.id === e.target.value);
            if (!next) return;
            const target = { userId: next.userId, role: next.role, schoolId: next.schoolId };
            if (enter(target)) router.push(homePath(target));
          }}
          className="h-8 min-w-0 max-w-[11rem] rounded-md border border-attention/35 bg-surface px-2 font-medium sm:max-w-xs"
        >
          <option value="" disabled>Choose demo account</option>
          {groups.map((g) => (
            <optgroup key={g} label={g}>
              {personas.filter((p) => p.group === g).map((p) => (
                <option key={p.id} value={p.id}>{p.label}: {p.name}</option>
              ))}
            </optgroup>
          ))}
        </select>
        <Link href="/demo" aria-label="Demo guide" className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 font-medium hover:bg-surface-subtle">
          <Compass className="h-3.5 w-3.5" aria-hidden />
          <span className="hidden sm:inline">Guide</span>
        </Link>
        <Modal
          title="Reset demonstration data?"
          description="Every change made in this browser is removed and the original sample data returns. No real data is affected."
          trigger={
            <button type="button" aria-label="Reset demo data" className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 font-medium hover:bg-surface-subtle">
              <RotateCcw className="h-3.5 w-3.5" aria-hidden />
              <span className="hidden sm:inline">Reset</span>
            </button>
          }
        >
          {(close) => (
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={close}>Keep changes</Button>
              <Button
                variant="destructive"
                onClick={() => {
                  reset();
                  announce({ ok: true, message: "Sample data restored." });
                  close();
                }}
              >
                Reset data
              </Button>
            </div>
          )}
        </Modal>
      </div>
    </div>
  );
}
