"use client";

import * as React from "react";
import { ActionForm, Values } from "@/components/shared/kit";
import { Button } from "@/components/ui/button";
import type { Outcome } from "@/lib/outcome";
import { cn } from "@/lib/utils";

export type Step = {
  title: string;
  content: React.ReactNode;
  /** Return what is missing, or null to continue. The rules engine still checks everything at the end. */
  check?: (values: Values) => string | null;
};

/** A long form, one step at a time. Every step stays mounted, so nothing typed is lost. */
export function StepForm({ steps, submitLabel, extra, draftKey, onSubmit, onDone }: {
  steps: Step[];
  submitLabel: string;
  /** Buttons shown on every step, such as Save draft. */
  extra?: React.ReactNode;
  draftKey?: string;
  onSubmit: (values: Values, intent: string) => Outcome;
  onDone?: () => void;
}) {
  const [at, setAt] = React.useState(0);
  const [problem, setProblem] = React.useState<string | null>(null);
  const root = React.useRef<HTMLDivElement>(null);
  const last = at === steps.length - 1;
  const go = (to: number) => {
    setProblem(null);
    setAt(to);
    root.current?.scrollIntoView({ block: "start" });
  };
  const next = () => {
    const form = root.current?.closest("form");
    const missing = form ? steps[at]?.check?.(new Values(new FormData(form))) ?? null : null;
    if (missing) setProblem(missing);
    else if (!last) go(at + 1);
  };
  return (
    <ActionForm
      submitLabel={submitLabel}
      draftKey={draftKey}
      onEnter={next}
      onDone={onDone}
      onSubmit={onSubmit}
      footer={
        <>
          {problem && <p role="alert" className="text-sm font-medium text-danger">{problem}</p>}
          <div className="flex flex-wrap justify-between gap-2 border-t border-border pt-4">
            <div>{at > 0 && <Button type="button" variant="ghost" onClick={() => go(at - 1)}>Back</Button>}</div>
            <div className="flex flex-wrap gap-2">
              {extra}
              {last ? <Button key="submit" type="submit" value="submit">{submitLabel}</Button> : <Button key="next" type="button" onClick={next}>Next</Button>}
            </div>
          </div>
        </>
      }
    >
      <div ref={root} className="scroll-mt-28">
        <ol className="mb-5 grid gap-2" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
          {steps.map((s, i) => (
            <li key={s.title} aria-current={i === at ? "step" : undefined} className={cn("border-t-4 pt-1.5 text-xs sm:text-sm", i <= at ? "border-primary text-ink" : "border-surface-muted text-ink-muted", i === at && "font-semibold")}>
              {i + 1}. {s.title}
            </li>
          ))}
        </ol>
        {steps.map((s, i) => <div key={s.title} hidden={i !== at} className="space-y-4">{s.content}</div>)}
      </div>
    </ActionForm>
  );
}
