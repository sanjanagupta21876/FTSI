import { ShieldAlert } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { MESSAGES } from "@/lib/messages";

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <Card className="border-dashed bg-surface">
      <CardContent className="flex flex-col items-center justify-center py-12 text-center">
        {icon && (
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg bg-surface-subtle text-ink-muted border border-border">
            {icon}
          </div>
        )}
        <h3 className="text-base font-semibold text-ink">{title}</h3>
        <p className="mt-1 max-w-md text-sm text-ink-muted leading-relaxed">{description}</p>
        {action && <div className="mt-5">{action}</div>}
      </CardContent>
    </Card>
  );
}

export function NoPermissionState({
  backHref = "/workspaces",
  backLabel = "Choose workspace",
  message = MESSAGES.states.noPermission,
}: {
  backHref?: string;
  backLabel?: string;
  message?: string;
}) {
  return (
    <Card className="border-danger/25 bg-danger-soft/40">
      <CardContent className="flex flex-col items-center py-12 text-center">
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg bg-danger-soft text-danger border border-danger/20">
          <ShieldAlert className="h-5 w-5" aria-hidden />
        </div>
        <h2 className="text-base font-semibold text-ink">Access restricted</h2>
        <p className="mt-1 max-w-md text-sm text-ink-muted">{message}</p>
        <Button asChild variant="secondary" className="mt-5">
          <Link href={backHref}>{backLabel}</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
