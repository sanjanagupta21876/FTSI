import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { monthsInWords, type PillarStep } from "@/lib/constants/pillar-steps";
import { cn } from "@/lib/utils";

/** One full-width band of a public page. */
export function Band({ id, title, intro, tint, split, children }: { id?: string; title: string; intro?: string; tint?: boolean; /** Title on the left and content on the right, on a laptop. */ split?: boolean; children: React.ReactNode }) {
  return (
    <section id={id} className={cn("py-14 sm:py-20", tint && "bg-surface-subtle")}>
      <div className={cn("mx-auto max-w-6xl px-4 sm:px-6", split && "lg:grid lg:grid-cols-[1fr_2fr] lg:gap-12")}>
        <h2 className="max-w-3xl font-display text-2xl font-bold leading-tight text-ink sm:text-[2rem]">{title}</h2>
        {intro && <p className="mt-3 max-w-2xl text-base leading-relaxed text-ink-muted">{intro}</p>}
        <div className={cn("mt-8 sm:mt-10", split && "lg:mt-0")}>{children}</div>
      </div>
    </section>
  );
}

export function RegisterBand({ title, text }: { title: string; text: string }) {
  return (
    <section className="on-dark bg-primary text-white">
      <div className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-4 py-14 sm:px-6 md:flex-row md:items-center md:justify-between">
        <div className="max-w-2xl space-y-2">
          <h2 className="font-display text-2xl font-bold leading-tight sm:text-[2rem]">{title}</h2>
          <p className="text-base leading-relaxed text-night-muted">{text}</p>
        </div>
        <Button asChild variant="accent" size="lg" className="min-h-12 shrink-0"><Link href="/register">Register your school</Link></Button>
      </div>
    </section>
  );
}

export function Faqs({ items }: { items: ReadonlyArray<readonly [question: string, answer: string]> }) {
  return (
    <div className="divide-y divide-border border-y border-border">
      {items.map(([q, a]) => (
        <details key={q} className="group">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 text-base font-semibold text-ink hover:text-primary [&::-webkit-details-marker]:hidden">
            {q}<ChevronDown className="h-5 w-5 shrink-0 text-ink-subtle transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <p className="max-w-2xl pb-5 text-base leading-relaxed text-ink-muted">{a}</p>
        </details>
      ))}
    </div>
  );
}

const LETTERS = ["A", "M", "J", "J", "A", "S", "O", "N", "D", "J", "F", "M"];
const columns = "md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] md:items-center md:gap-8";

/** The school year as rows of twelve months. The months are also written in words beside each bar. */
export function YearTable({ rows, color }: { rows: Array<{ title: string; text: string; when?: string; windows: PillarStep["windows"] }>; color: string }) {
  return (
    <div>
      <div className={cn("hidden pb-2", columns)} aria-hidden>
        <span />
        <span className="grid grid-cols-12 text-center text-xs text-ink-muted">{LETTERS.map((m, i) => <span key={i}>{m}</span>)}</span>
      </div>
      <ol className="border-t border-border">
        {rows.map((r) => (
          <li key={r.title} className={cn("space-y-2.5 border-b border-border py-4 md:space-y-0", columns)}>
            <div className="min-w-0">
              <p className="text-base text-ink"><span className="font-semibold">{r.title}</span><span className="text-ink-muted">, {r.when ?? monthsInWords(r.windows)}</span></p>
              <p className="mt-0.5 text-sm text-ink-muted">{r.text}</p>
            </div>
            <div className="grid grid-cols-12 gap-0.5" aria-hidden>
              {LETTERS.map((_, m) => {
                const inside = (n: number) => r.windows.some(([from, to]) => n >= from && n <= to);
                const on = inside(m);
                return <span key={m} className={cn("h-3 md:h-6", on ? cn("-mr-0.5", !inside(m - 1) && "rounded-l", !inside(m + 1) && "mr-0 rounded-r") : "rounded-sm bg-surface-muted")} style={on ? { background: color } : undefined} />;
              })}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
