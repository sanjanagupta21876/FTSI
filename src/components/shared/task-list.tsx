import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { Due } from "@/components/shared/kit";

export type TaskItem = { id: string; title: string; detail: string; href: string; dueOn?: string; overdue?: boolean; action?: string };

/** What to do, why, by when and one button that opens the exact place to finish it. */
export function TaskList({ items, empty }: { items: TaskItem[]; empty: React.ReactNode }) {
  if (!items.length)
    return (
      <div className="flex items-start gap-2.5 py-1 text-sm text-ink-muted">
        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" aria-hidden />
        <div>{empty}</div>
      </div>
    );
  return (
    <ul className="divide-y divide-border">
      {items.map((t) => (
        <li key={t.id} className="relative flex min-h-14 items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
          <div className="min-w-0">
            <Link href={t.href} className="text-sm font-medium text-ink after:absolute after:inset-0 hover:text-primary">{t.title}</Link>
            <p className="text-xs text-ink-muted">
              {t.detail}
              {t.dueOn && <>. <Due on={t.dueOn} overdue={t.overdue} /></>}
            </p>
          </div>
          <span aria-hidden className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-primary">
            {t.action ?? "Open"} <ArrowRight className="h-4 w-4" />
          </span>
        </li>
      ))}
    </ul>
  );
}
