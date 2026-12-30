"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Compass, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { formatDisplayDate } from "@/lib/dates";
import { DEMO_TODAY } from "@/lib/demo/clock";
import { homePath, listPersonas, personaId } from "@/lib/workspace/selectors";
import { useDemo } from "@/lib/demo/store";
import { clearAllDrafts } from "@/lib/form-draft";
import { announce } from "@/components/shared/kit";

const control = "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md border border-border bg-surface px-3 text-sm font-medium hover:bg-surface-subtle md:min-h-7 md:px-2.5 md:text-xs";

function DemoControls({ onDone }: { onDone?: () => void }) {
  const { state, isReady, session, enter, reset } = useDemo();
  const router = useRouter();
  const personas = isReady ? listPersonas(state) : [];
  const groups = [...new Set(personas.map((p) => p.group))];
  return (
    <div className="flex flex-col gap-3 md:flex-row md:items-center md:gap-1.5">
      <select
        aria-label="Switch demo account"
        value={session ? personaId(session) : ""}
        onChange={(e) => {
          const next = personas.find((p) => p.id === e.target.value);
          if (!next) return;
          const target = { userId: next.userId, role: next.role, schoolId: next.schoolId };
          if (enter(target)) router.push(homePath(target));
          onDone?.();
        }}
        className="min-h-11 min-w-0 rounded-md border border-border bg-surface px-2 text-sm font-medium md:min-h-7 md:max-w-xs md:text-xs"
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
      <Link href="/demo" onClick={onDone} className={control}><Compass className="h-3.5 w-3.5" aria-hidden />Guide</Link>
      <Modal
        title="Reset demonstration data?"
        description="Every change made in this browser is removed and the original sample data returns. No real data is affected."
        trigger={<button type="button" className={control}><RotateCcw className="h-3.5 w-3.5" aria-hidden />Reset</button>}
      >
        {(close) => (
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={close}>Keep changes</Button>
            <Button
              variant="destructive"
              onClick={() => {
                reset();
                clearAllDrafts();
                announce({ ok: true, message: "Sample data restored." });
                close();
                onDone?.();
              }}
            >
              Reset data
            </Button>
          </div>
        )}
      </Modal>
    </div>
  );
}

/** Always visible in Demo Mode, so sample data is never mistaken for a real school. */
export function DemoBanner() {
  return (
    <div role="region" aria-label="Demonstration controls" className="no-print sticky top-0 z-40 flex h-[var(--banner-height)] items-center justify-between gap-2 border-b border-attention/30 bg-attention-soft px-4 text-xs text-ink sm:px-5">
      <p className="flex min-w-0 items-center gap-2">
        <strong className="shrink-0 font-semibold text-attention">Demo</strong>
        <span className="truncate text-ink-muted">Sample data<span className="hidden lg:inline">, saved in this browser only</span>. Date {formatDisplayDate(DEMO_TODAY)}</span>
      </p>
      <div className="hidden md:block"><DemoControls /></div>
      <div className="md:hidden">
        <Modal title="Demo" description="Switch account, open the guide or start again." trigger={<button type="button" className="inline-flex h-9 items-center px-2 text-sm font-medium text-primary underline underline-offset-2">Demo menu</button>}>
          {(close) => <DemoControls onDone={close} />}
        </Modal>
      </div>
    </div>
  );
}
