import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { PillarScene } from "@/components/public/pillar-scene";
import { cn } from "@/lib/utils";

export type BreadcrumbItem = {
  label: string;
  href?: string;
};

export function PageHeader({
  title,
  description,
  breadcrumbs,
  actions,
  scene,
}: {
  title: string;
  description?: string;
  breadcrumbs?: BreadcrumbItem[];
  actions?: React.ReactNode;
  /** A pillar number. Turns the header into a blue banner with that classroom, as on the website. For home and pillar pages. */
  scene?: number;
}) {
  return (
    <header className={cn("mb-6 flex flex-col gap-3 sm:flex-row sm:justify-between", scene ? "on-dark relative overflow-hidden rounded-lg bg-night p-5 text-white sm:min-h-36 sm:items-center sm:p-7 md:pr-72" : "sm:items-start")}>
      {scene && <PillarScene number={scene} className="absolute inset-y-0 right-0 hidden h-full w-64 md:block" />}
      <div className="min-w-0">
        {breadcrumbs && breadcrumbs.length > 0 && (
          <nav aria-label="Breadcrumb" className={cn("mb-2 flex flex-wrap items-center gap-1 text-xs", scene ? "text-night-muted" : "text-ink-muted")}>
            {breadcrumbs.map((item, idx) => (
              <span key={`${item.label}-${idx}`} className="inline-flex items-center gap-1">
                {idx > 0 && <ChevronRight className="h-3.5 w-3.5 text-ink-subtle" aria-hidden />}
                {item.href ? (
                  <Link href={item.href} className={cn("hover:underline", !scene && "hover:text-primary")}>
                    {item.label}
                  </Link>
                ) : (
                  <span className={cn("font-medium", !scene && "text-ink")}>{item.label}</span>
                )}
              </span>
            ))}
          </nav>
        )}
        <h1 className={cn("font-display text-2xl font-bold leading-tight", scene ? "sm:text-3xl" : "text-ink")}>{title}</h1>
        {description && (
          <p className={cn("mt-1 max-w-2xl text-sm leading-relaxed", scene ? "text-night-muted" : "text-ink-muted")}>{description}</p>
        )}
      </div>
      {actions && <div className={cn("flex shrink-0 flex-wrap items-center gap-2", scene && "[&_a]:bg-accent! [&_a]:text-night! [&_button]:text-white!")}>{actions}</div>}
    </header>
  );
}
