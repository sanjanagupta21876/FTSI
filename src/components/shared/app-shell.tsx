"use client";

import * as React from "react";
import * as Dialog from "@radix-ui/react-dialog";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  ArrowLeftRight,
  Award,
  Bell,
  Building2,
  Calendar,
  CheckSquare,
  ClipboardCheck,
  FileCheck2,
  FileSpreadsheet,
  FlaskConical,
  History,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  MessageSquareText,
  Settings,
  ShieldCheck,
  UserCheck,
  UserCircle,
  Users,
  X,
} from "lucide-react";
import { cn, getInitials } from "@/lib/utils";
import { MESSAGES } from "@/lib/messages";
import { ROLE_META, type AppRole, type WorkspaceOption } from "@/lib/constants/roles";
import { Button } from "@/components/ui/button";
import { signOutAction } from "@/features/auth/actions";

export type NavIconKey =
  | "dashboard"
  | "schools"
  | "mentors"
  | "users"
  | "scorecards"
  | "settings"
  | "audit-log"
  | "reviews"
  | "visits"
  | "team"
  | "audit"
  | "plan"
  | "calendar"
  | "activities"
  | "approvals"
  | "evidence"
  | "lab"
  | "actions"
  | "check-ins"
  | "back";

const NAV_ICONS: Record<NavIconKey, React.ComponentType<{ className?: string }>> = {
  dashboard: LayoutDashboard,
  schools: Building2,
  mentors: UserCheck,
  users: Users,
  scorecards: Award,
  settings: Settings,
  "audit-log": History,
  reviews: FileCheck2,
  visits: ClipboardCheck,
  team: Users,
  audit: ShieldCheck,
  plan: FileSpreadsheet,
  calendar: Calendar,
  activities: Activity,
  approvals: CheckSquare,
  evidence: ListChecks,
  lab: FlaskConical,
  actions: MessageSquareText,
  "check-ins": ClipboardCheck,
  back: ArrowLeft,
};

export type NavItem = {
  label: string;
  href: string;
  icon: NavIconKey;
  exact?: boolean;
};

export function AppShell({
  navItems,
  role,
  workspaceLabel,
  userName,
  userEmail,
  unreadNotifications = 0,
  workspaces = [],
  homeHref = "/workspaces",
  onSignOut,
  children,
}: {
  navItems: NavItem[];
  role: AppRole;
  workspaceLabel: string;
  userName: string;
  userEmail: string;
  unreadNotifications?: number;
  workspaces?: WorkspaceOption[];
  homeHref?: string;
  /** Demo Mode ends its own browser session. Live mode always uses the server action. */
  onSignOut?: () => void;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const isActive = (item: NavItem) => {
    if (item.exact) return pathname === item.href;
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-surface border-r border-border">
      {/* Platform identity */}
      <div className="flex h-16 items-center justify-between px-4 border-b border-border">
        <Link href={homeHref} className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary text-white font-semibold text-xs tracking-tight">
            FT
          </div>
          <div className="min-w-0 leading-tight">
            <p className="text-sm font-semibold text-ink truncate">{MESSAGES.brand.name}</p>
            <p className="text-xs text-ink-muted truncate">{MESSAGES.brand.organisation}</p>
          </div>
        </Link>
        <button
          type="button"
          className="rounded-md p-2 text-ink-muted hover:bg-surface-muted lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Active workspace & role pill */}
      <div className="px-3 py-3 border-b border-border/70 bg-surface-subtle/60">
        <p className="text-xs text-ink-muted">
          Current workspace
        </p>
        <p className="mt-0.5 text-sm font-medium text-ink truncate">{workspaceLabel}</p>
        <p className="text-xs text-primary font-medium">{ROLE_META[role].label}</p>
        {workspaces.length > 1 && (
          <Link
            href="/workspaces"
            className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-primary"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden />
            {MESSAGES.actions.switchWorkspace}
          </Link>
        )}
      </div>

      {/* Role-specific navigation */}
      <nav aria-label="Workspace navigation" className="flex-1 overflow-y-auto px-2.5 py-3 space-y-0.5">
        {navItems.map((item) => {
          const Icon = NAV_ICONS[item.icon];
          const active = isActive(item);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex min-h-11 lg:min-h-9 items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-primary-soft text-primary"
                  : "text-ink-muted hover:bg-surface-subtle hover:text-ink",
              )}
              aria-current={active ? "page" : undefined}
            >
              <Icon
                className={cn("h-4 w-4 shrink-0", active ? "text-primary" : "text-ink-subtle")}
                aria-hidden
              />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Bottom utility links */}
      <div className="border-t border-border px-2.5 py-3 space-y-0.5">
        <Link
          href="/notifications"
          onClick={() => setMobileOpen(false)}
          className={cn(
            "flex min-h-11 lg:min-h-9 items-center justify-between rounded-md px-3 py-2 text-sm font-medium transition-colors",
            pathname === "/notifications"
              ? "bg-primary-soft text-primary"
              : "text-ink-muted hover:bg-surface-subtle hover:text-ink",
          )}
        >
          <span className="flex items-center gap-2.5">
            <Bell className="h-4 w-4 text-ink-subtle" aria-hidden />
            Notifications
          </span>
          {unreadNotifications > 0 && (
            <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1.5 py-0.5 text-xs font-semibold text-white">
              {unreadNotifications}
            </span>
          )}
        </Link>
        <Link
          href="/profile"
          onClick={() => setMobileOpen(false)}
          className={cn(
            "flex min-h-11 lg:min-h-9 items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors",
            pathname === "/profile"
              ? "bg-primary-soft text-primary"
              : "text-ink-muted hover:bg-surface-subtle hover:text-ink",
          )}
        >
          <UserCircle className="h-4 w-4 text-ink-subtle" aria-hidden />
          Profile &amp; settings
        </Link>

        <div className="mt-2 pt-2 border-t border-border/70 flex items-center justify-between px-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary text-xs font-semibold">
              {getInitials(userName || userEmail || "U")}
            </div>
            <div className="min-w-0 leading-tight">
              <p className="text-xs font-medium text-ink truncate">{userName}</p>
              <p className="text-xs text-ink-muted truncate">{userEmail}</p>
            </div>
          </div>
          <form action={onSignOut ?? signOutAction}>
            <Button
              type="submit"
              variant="ghost"
              size="icon"
              title={MESSAGES.actions.signOut}
              aria-label={MESSAGES.actions.signOut}
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </form>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-surface-subtle">
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:sticky lg:top-[var(--banner-height,0px)] lg:h-[calc(100dvh-var(--banner-height,0px))] no-print">
        {sidebarContent}
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-[var(--banner-height,0px)] z-30 flex h-14 items-center justify-between border-b border-border bg-surface px-3 lg:hidden no-print">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-ink hover:bg-surface-muted"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0 leading-tight">
            <p className="text-sm font-semibold text-ink truncate">{MESSAGES.brand.name}</p>
            <p className="text-xs text-ink-muted truncate">{workspaceLabel}</p>
          </div>
        </div>
        <Link
          href="/notifications"
          aria-label="Notifications"
          className="relative inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-ink-muted hover:bg-surface-muted"
        >
          <Bell className="h-5 w-5" />
          {unreadNotifications > 0 && (
            <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-danger" />
          )}
        </Link>
      </header>

      {/* Mobile navigation: focus is trapped and Escape closes it */}
      <Dialog.Root open={mobileOpen} onOpenChange={setMobileOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/40 lg:hidden" />
          <Dialog.Content aria-describedby={undefined} className="fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] focus:outline-none lg:hidden">
            <Dialog.Title className="sr-only">Navigation</Dialog.Title>
            {sidebarContent}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Main workspace content */}
      <main id="main" className="flex-1 min-w-0 px-4 py-6 sm:px-6 lg:px-8 max-w-[1360px] w-full mx-auto">
        {children}
      </main>
    </div>
  );
}
