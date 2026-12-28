import { DemoShell } from "@/components/demo/shell";
import { DemoNotifications } from "@/components/demo/account";
import Link from "next/link";
import { Bell } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/states";
import { ConfigBanner } from "@/components/shared/banners";
import { isDemoMode, isSupabaseConfigured } from "@/lib/env";
import { requireSession } from "@/lib/auth/guards";
import { createServerSupabaseClient } from "@/lib/database/server";
import { formatDisplayDateTime } from "@/lib/dates";
import { markNotificationReadAction } from "@/features/notifications/actions";

export default async function NotificationsPage() {
  if (isDemoMode()) return <DemoShell><DemoNotifications /></DemoShell>;
  const configured = isSupabaseConfigured();
  const session = configured ? await requireSession() : null;
  let items: Array<{
    id: string;
    title: string;
    event: string;
    path: string;
    priority: "normal" | "high";
    read_at: string | null;
    created_at: string;
  }> = [];

  if (configured && session) {
    const supabase = await createServerSupabaseClient();
    const { data } = await supabase!
      .from("notifications")
      .select("id, title, event, path, priority, read_at, created_at")
      .eq("user_id", session.userId)
      .order("created_at", { ascending: false })
      .limit(50);
    items = data ?? [];
  }

  return (
    <div className="min-h-screen bg-surface-subtle">
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        {!configured && <ConfigBanner />}
        <PageHeader
          title="Notifications"
          description="Approvals, review returns, due-date reminders and escalations."
          breadcrumbs={[
            { label: "Workspaces", href: "/workspaces" },
            { label: "Notifications" },
          ]}
        />

        {items.length === 0 ? (
          <EmptyState
            icon={<Bell className="h-5 w-5" />}
            title="You are all caught up"
            description="No in-app notifications are waiting for your attention."
            action={
              <Button asChild variant="secondary">
                <Link href="/workspaces">Return to workspace</Link>
              </Button>
            }
          />
        ) : (
          <Card>
            <CardContent className="p-0 divide-y divide-border">
              {items.map((n) => (
                <div
                  key={n.id}
                  className={`flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between ${
                    n.read_at ? "bg-surface" : "bg-primary-soft/35"
                  }`}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {!n.read_at && <Badge variant="primary">New</Badge>}
                      {n.priority === "high" && <Badge variant="danger">Action needed</Badge>}
                      <span className="text-xs text-ink-muted">
                        {formatDisplayDateTime(n.created_at)}
                      </span>
                    </div>
                    <Link href={n.path} className="block text-sm font-medium text-ink hover:text-primary hover:underline">
                      {n.title}
                    </Link>
                  </div>
                  {!n.read_at && (
                    <form
                      action={async () => {
                        "use server";
                        await markNotificationReadAction({ notificationId: n.id });
                      }}
                    >
                      <Button type="submit" variant="secondary" size="sm">
                        Mark read
                      </Button>
                    </form>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
