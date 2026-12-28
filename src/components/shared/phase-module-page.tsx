import Link from "next/link";
import { Layers } from "lucide-react";
import { PageHeader, type BreadcrumbItem } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function PhaseModulePage({
  title,
  description,
  screenId,
  phase,
  breadcrumbs,
  backHref,
  backLabel = "Back to overview",
  details,
}: {
  title: string;
  description: string;
  screenId: string;
  phase: string;
  breadcrumbs: BreadcrumbItem[];
  backHref: string;
  backLabel?: string;
  details: string[];
}) {
  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        description={description}
        breadcrumbs={breadcrumbs}
        actions={
          <div className="flex items-center gap-2">
            <Badge variant="neutral">{screenId}</Badge>
            <Badge variant="primary">{phase}</Badge>
          </div>
        }
      />

      <EmptyState
        icon={<Layers className="h-5 w-5" />}
        title={`Scheduled for ${phase}`}
        description="The database tables, foreign keys and Row Level Security policies for this module are created in Phase 1 migrations. The interactive workflow, server actions and end-to-end tests will be built in the scheduled phase below without placeholder data."
        action={
          <div className="space-y-4">
            <ul className="mx-auto max-w-md space-y-1.5 text-left text-xs text-ink-muted">
              {details.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <Button asChild variant="secondary" size="sm">
              <Link href={backHref}>{backLabel}</Link>
            </Button>
          </div>
        }
      />
    </div>
  );
}
