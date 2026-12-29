"use client";

import * as React from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, ExternalLink, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { Textarea } from "@/components/ui/input";
import type { Outcome } from "@/lib/demo/engine";
import type { ProgressBand } from "@/features/scorecards/pillar-progress";
import { formatDisplayDate } from "@/lib/dates";
import { cn } from "@/lib/utils";

/* ---------------------------------------------------------------- notices */

type Notice = Outcome & { id: number };
let notice: Notice | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function setNotice(next: Notice | null) {
  notice = next;
  listeners.forEach((l) => l());
}

/** Show exactly what a command returned. Nothing announces success on its own. */
export function announce(outcome: Outcome): Outcome {
  clearTimeout(timer);
  setNotice({ ...outcome, id: (notice?.id ?? 0) + 1 });
  timer = setTimeout(() => setNotice(null), 6000);
  return outcome;
}

export function NoticeHost() {
  const current = React.useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => notice,
    () => null,
  );
  return (
    <div aria-live="polite" className="no-print pointer-events-none fixed inset-x-4 bottom-4 z-[60] flex justify-center lg:right-auto lg:left-3 lg:w-[14.5rem]">
      {current && (
        <div key={current.id} className="pointer-events-auto flex max-w-md items-start gap-2.5 rounded-lg border border-border bg-surface px-4 py-3 text-sm shadow-lg">
          {current.ok ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden />
          )}
          <div className="min-w-0">
            <p className="text-ink">{current.message}</p>
            {current.ok && <p className="mt-0.5 text-xs text-ink-muted">Demo data, saved in this browser only.</p>}
          </div>
          <button type="button" aria-label="Dismiss" onClick={() => setNotice(null)} className="rounded p-0.5 text-ink-subtle hover:text-ink">
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ forms */

export function Field({ label, hint, className, children }: { label: string; hint?: string; className?: string; children: React.ReactElement<{ id?: string; "aria-describedby"?: string }> }) {
  const id = React.useId();
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      {React.cloneElement(children, { id, ...(hint ? { "aria-describedby": `${id}-hint` } : {}) })}
      {hint && <p id={`${id}-hint`} className="text-xs text-ink-muted">{hint}</p>}
    </div>
  );
}

/** Typed access to submitted form values. */
export class Values {
  constructor(private readonly data: FormData) {}
  text(name: string): string {
    const v = this.data.get(name);
    return typeof v === "string" ? v : "";
  }
  /** Blank becomes NaN so the rules engine rejects it instead of reading it as 0. */
  number(name: string): number {
    const v = this.text(name).trim();
    return v === "" ? Number.NaN : Number(v);
  }
  checked(name: string): boolean {
    return this.data.has(name);
  }
  all(name: string): string[] {
    return this.data.getAll(name).filter((v): v is string => typeof v === "string");
  }
}

export function ActionForm({
  onSubmit,
  onDone,
  submitLabel,
  submitVariant = "default",
  extra,
  children,
}: {
  onSubmit: (values: Values, intent: string) => Outcome;
  onDone?: () => void;
  submitLabel: string;
  submitVariant?: ButtonProps["variant"];
  /** Additional buttons. A submit button's value arrives as `intent`. */
  extra?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const [error, setError] = React.useState<string | null>(null);
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        const submitter = (event.nativeEvent as SubmitEvent).submitter;
        const intent = submitter instanceof HTMLButtonElement ? submitter.value : "";
        const outcome = onSubmit(new Values(new FormData(event.currentTarget)), intent);
        setError(outcome.ok ? null : outcome.message);
        if (outcome.ok) {
          announce(outcome);
          onDone?.();
        }
      }}
    >
      {children}
      {error && (
        <p role="alert" className="flex items-start gap-2 rounded-md border border-danger/25 bg-danger-soft px-3 py-2 text-sm text-danger">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          {error}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        {extra}
        <Button type="submit" variant={submitVariant} value="submit">
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}

/** Button that opens a dialog asking for a written reason. */
export function ReasonButton({
  label,
  title,
  description,
  fieldLabel = "Reason",
  variant = "secondary",
  size = "sm",
  onSubmit,
}: {
  label: string;
  title: string;
  description?: string;
  fieldLabel?: string;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  onSubmit: (reason: string) => Outcome;
}) {
  return (
    <Modal title={title} description={description} trigger={<Button variant={variant} size={size}>{label}</Button>}>
      {(close) => (
        <ActionForm submitLabel={label} onDone={close} onSubmit={(v) => onSubmit(v.text("reason"))}>
          <Field label={fieldLabel} hint="Do not enter student names, contact details or incident details.">
            <Textarea name="reason" />
          </Field>
        </ActionForm>
      )}
    </Modal>
  );
}

/* --------------------------------------------------------------- display */

export function Section({ title, description, action, flush, children }: { title: string; description?: string; action?: React.ReactNode; flush?: boolean; children: React.ReactNode }) {
  return (
    <Card className="min-w-0">
      <CardHeader className="flex-row flex-wrap items-start justify-between gap-3 px-4 py-3.5 sm:px-5">
        <div className="min-w-0">
          <CardTitle>{title}</CardTitle>
          {description && <CardDescription className="mt-0.5 text-xs">{description}</CardDescription>}
        </div>
        {action}
      </CardHeader>
      <CardContent className={flush ? "p-0" : "p-4 sm:p-5"}>{children}</CardContent>
    </Card>
  );
}

export type Stat = { label: string; value: React.ReactNode; detail?: string; href?: string; tone?: "danger" | "attention" };

/** One row of headline figures. Each links to the records behind it. */
export function StatRow({ items }: { items: Stat[] }) {
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border lg:grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))]">
      {items.map((s) => {
        const body = (
          <>
            <dt className="text-xs font-medium text-ink-muted">{s.label}</dt>
            <dd className={cn("mt-1 text-2xl font-semibold tabular-nums", s.tone === "danger" ? "text-danger" : s.tone === "attention" ? "text-attention" : "text-ink")}>{s.value}</dd>
            {s.detail && <dd className="mt-0.5 text-xs text-ink-muted">{s.detail}</dd>}
          </>
        );
        return s.href ? (
          <div key={s.label} className="relative bg-surface p-4 hover:bg-surface-subtle">
            {body}
            <Link href={s.href} className="absolute inset-0" aria-label={`Open ${s.label.toLowerCase()}`} />
          </div>
        ) : (
          <div key={s.label} className="bg-surface p-4">{body}</div>
        );
      })}
    </dl>
  );
}

export function Muted({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-ink-muted">{children}</p>;
}

export function Facts({ items }: { items: Array<[label: string, value: React.ReactNode]> }) {
  return (
    <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-xs text-ink-muted">{label}</dt>
          <dd className="mt-0.5 break-words text-sm font-medium text-ink">{value || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

export const BANDS: Record<ProgressBand, { label: string; variant: "success" | "attention" | "danger" | "neutral" }> = {
  on_track: { label: "On track", variant: "success" },
  progressing: { label: "Progressing", variant: "attention" },
  needs_support: { label: "Needs support", variant: "danger" },
  no_data: { label: "No data yet", variant: "neutral" },
};

export function BandLabel({ band }: { band: ProgressBand }) {
  return <Badge variant={BANDS[band].variant}>{BANDS[band].label}</Badge>;
}

export const score = (value: number | null | undefined) => (value === null || value === undefined ? "—" : `${Math.round(value)}%`);

/** Single-hue progress bar. The number beside it carries the value. */
export function Bar({ value, label }: { value: number | null; label: string }) {
  const width = Math.min(100, Math.max(0, value ?? 0));
  return (
    <div role="img" aria-label={`${label}: ${score(value)}`} title={`${label}: ${score(value)}`} className="h-2 w-full overflow-hidden rounded-sm bg-surface-muted">
      <div className="h-full rounded-r-sm bg-primary" style={{ width: `${width}%` }} />
    </div>
  );
}

export function BarList({ items }: { items: Array<{ label: string; value: number | null; note?: React.ReactNode; href?: string }> }) {
  return (
    <ul className="space-y-3.5">
      {items.map((i) => (
        <li key={i.label}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            {i.href ? <Link href={i.href} className="font-medium text-ink hover:text-primary hover:underline">{i.label}</Link> : <span className="font-medium text-ink">{i.label}</span>}
            <span className="shrink-0 text-right tabular-nums text-ink">
              {score(i.value)}
              {i.note && <span className="ml-2 text-xs text-ink-muted">{i.note}</span>}
            </span>
          </div>
          <Bar value={i.value} label={i.label} />
        </li>
      ))}
    </ul>
  );
}

/** Demonstration links point at reserved .example hosts, so they are shown but never opened. */
export function EvidenceLink({ url }: { url: string }) {
  const host = new URL(url).hostname;
  if (host.endsWith(".example")) return <span className="text-xs text-ink-muted">{host} (sample link)</span>;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
      {host} <ExternalLink className="h-3 w-3" aria-hidden />
    </a>
  );
}

export function Due({ on, overdue }: { on: string; overdue?: boolean }) {
  return <span className={cn("whitespace-nowrap text-xs", overdue ? "font-medium text-danger" : "text-ink-muted")}>{overdue ? "Overdue, " : "Due "}{formatDisplayDate(on)}</span>;
}

export function PageSkeleton() {
  return (
    <div role="status" className="space-y-5">
      <span className="sr-only">Loading</span>
      <div className="h-7 w-56 rounded bg-surface-muted" />
      <div className="h-24 rounded-lg border border-border bg-surface" />
      <div className="h-64 rounded-lg border border-border bg-surface" />
    </div>
  );
}
