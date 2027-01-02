"use client";

import * as React from "react";
import * as Dialog from "@radix-ui/react-dialog";
import * as Dropdown from "@radix-ui/react-dropdown-menu";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  ArrowLeftRight,
  Award,
  GraduationCap,
  Bell,
  Building2,
  Calendar,
  CheckSquare,
  ChevronDown,
  ClipboardCheck,
  FileCheck2,
  FileSpreadsheet,
  FlaskConical,
  History,
  FileSignature,
  Inbox,
  Presentation,
  Route,
  LayoutDashboard,
  ListChecks,
  ListTodo,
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
import { getBottomNavItems } from "@/lib/navigation";
import { ROLE_META, type AppRole, type WorkspaceOption } from "@/lib/constants/roles";
import { signOutAction } from "@/features/auth/actions";
import { clearAllDrafts } from "@/lib/form-draft";

export type NavIconKey =
  | "dashboard"
  | "schools"
  | "registrations"
  | "mou"
  | "onboarding"
  | "induction"
  | "mentors"
  | "users"
  | "scorecards"
  | "year-end"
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
  | "tasks"
  | "evidence"
  | "lab"
  | "actions"
  | "check-ins"
  | "notifications"
  | "profile";

const NAV_ICONS: Record<NavIconKey, React.ComponentType<{ className?: string }>> = {
  dashboard: LayoutDashboard,
  schools: Building2,
  registrations: Inbox,
  mou: FileSignature,
  onboarding: Route,
  induction: Presentation,
  mentors: UserCheck,
  users: Users,
  scorecards: Award,
  "year-end": GraduationCap,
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
  tasks: ListTodo,
  evidence: ListChecks,
  lab: FlaskConical,
  actions: MessageSquareText,
  "check-ins": ClipboardCheck,
  notifications: Bell,
  profile: UserCircle,
};

export type NavItem = {
  label: string;
  href: string;
  icon: NavIconKey;
  exact?: boolean;
  /** Short heading in the menu. Items without a group come first. */
  group?: string;
  /** Name for the narrow bar on phones. */
  shortLabel?: string;
  /** Shown only when something is waiting. */
  count?: number;
  /** Planned but not open yet. Shown as text, not as a link. */
  soon?: boolean;
};

const isActive = (item: NavItem, pathname: string) => pathname === item.href || (!item.exact && pathname.startsWith(`${item.href}/`));

const Count = ({ value, dark }: { value?: number; dark?: boolean }) =>
  value ? (
    <span className={cn("inline-flex min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-semibold tabular-nums", dark ? "bg-white text-night" : "bg-primary text-white")}>
      {value}
      <span className="sr-only"> waiting</span>
    </span>
  ) : null;

const rowClass = (active: boolean, dark?: boolean) =>
  cn(
    "flex min-h-11 items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors lg:min-h-9",
    dark
      ? active ? "bg-accent text-night" : "text-night-muted hover:bg-night-soft hover:text-white"
      : active ? "bg-primary-soft text-primary" : "text-ink-muted hover:bg-surface-subtle hover:text-ink",
  );

/** `dark` is the blue side menu on laptops. The menu on phones is white. */
function MenuLinks({ items, pathname, onNavigate, dark }: { items: NavItem[]; pathname: string; onNavigate?: () => void; dark?: boolean }) {
  const groups = [...new Set(items.map((i) => i.group ?? ""))].sort((a, b) => Number(!!a) - Number(!!b));
  return (
    <div className="space-y-4">
      {groups.map((group) => (
        <div key={group}>
          {group && <p aria-hidden className={cn("mb-1 px-3 text-xs", dark ? "text-night-muted" : "text-ink-subtle")}>{group}</p>}
          <ul className="space-y-0.5" {...(group ? { "aria-label": group } : {})}>
            {items.filter((i) => (i.group ?? "") === group).map((item) => {
              const Icon = NAV_ICONS[item.icon];
              const active = isActive(item, pathname);
              return (
                <li key={item.href}>
                  {item.soon ? (
                    <span className="flex min-h-11 items-center gap-2.5 px-3 py-2 text-sm opacity-80 lg:min-h-9"><Icon className="h-4 w-4 shrink-0" aria-hidden /><span className="flex-1">{item.label}</span><span className="text-xs">Soon</span></span>
                  ) : (
                    <Link href={item.href} onClick={onNavigate} aria-current={active ? "page" : undefined} className={rowClass(active, dark)}>
                      <Icon className="h-4 w-4 shrink-0" aria-hidden />
                      <span className="flex-1">{item.label}</span>
                      <Count value={item.count} dark={dark} />
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function AppShell({
  navItems,
  role,
  workspaceLabel,
  userName,
  userEmail,
  unreadNotifications = 0,
  workspaces = [],
  homeHref = "/workspaces",
  backHref,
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
  /** Set when FTSI staff have opened a school. Shows the school's name and a way back. */
  backHref?: string;
  /** Demo Mode ends its own browser session. Live mode always uses the server action. */
  onSignOut?: () => void;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = React.useState(false);
  const signOutForm = React.useRef<HTMLFormElement>(null);
  const bottomItems = getBottomNavItems(role, navItems, unreadNotifications);
  const menuItem = "flex min-h-10 cursor-pointer items-center gap-2.5 rounded-md px-3 text-sm text-ink outline-none data-[highlighted]:bg-surface-muted";
  const close = () => setMoreOpen(false);

  const bell = (
    <Link
      href="/notifications"
      aria-label={unreadNotifications ? `Notifications, ${unreadNotifications} unread` : "Notifications"}
      aria-current={pathname === "/notifications" ? "page" : undefined}
      className="relative inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-ink-muted hover:bg-surface-muted lg:min-h-9 lg:min-w-9"
    >
      <Bell className="h-5 w-5" aria-hidden />
      {unreadNotifications > 0 && <span aria-hidden className="absolute right-2 top-2 h-2 w-2 rounded-full bg-danger" />}
    </Link>
  );

  return (
    <div className="min-h-screen bg-surface-subtle lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[70] focus:rounded-md focus:bg-surface focus:px-4 focus:py-2.5 focus:text-sm focus:font-medium focus:text-primary focus:shadow-lg">
        Skip to content
      </a>
      <form ref={signOutForm} action={onSignOut ?? signOutAction} onSubmit={clearAllDrafts} hidden />

      <aside className="on-dark no-print hidden bg-night text-white lg:sticky lg:top-[var(--banner-height,0px)] lg:flex lg:h-[calc(100dvh-var(--banner-height,0px))] lg:flex-col">
        <Link href={homeHref} className="flex h-14 shrink-0 items-center gap-2.5 px-4">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-accent font-display text-xs font-bold text-night" aria-hidden>FT</span>
          <span className="font-display text-base font-bold">{MESSAGES.brand.name}</span>
        </Link>
        <nav aria-label="Main menu" className="flex-1 overflow-y-auto px-2.5 py-2">
          <MenuLinks items={navItems} pathname={pathname} dark />
        </nav>
      </aside>

      <div className="min-w-0">
        <header className="no-print sticky top-[var(--banner-height,0px)] z-30 flex h-14 items-center justify-between gap-3 border-b border-border bg-surface px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            {backHref && (
              <Link href={backHref} className="inline-flex min-h-11 shrink-0 items-center gap-1.5 text-sm font-medium text-primary hover:underline lg:min-h-9">
                <ArrowLeft className="h-4 w-4" aria-hidden />
                <span className="sr-only sm:not-sr-only">Back to schools</span>
              </Link>
            )}
            <p className="min-w-0 leading-tight lg:flex lg:items-baseline lg:gap-2">
              <span className="block truncate text-sm font-semibold text-ink">{workspaceLabel}</span>
              <span className="block truncate text-xs text-ink-muted">{ROLE_META[role].label}</span>
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {bell}
            <Dropdown.Root>
              <Dropdown.Trigger aria-label="Your account" className="hidden min-h-9 items-center gap-2 rounded-md px-1.5 text-sm font-medium text-ink hover:bg-surface-muted lg:inline-flex">
                <span aria-hidden className="flex h-7 w-7 items-center justify-center rounded-full bg-primary-soft text-xs font-semibold text-primary">{getInitials(userName || userEmail || "U")}</span>
                <span className="max-w-40 truncate">{userName}</span>
                <ChevronDown className="h-4 w-4 text-ink-subtle" aria-hidden />
              </Dropdown.Trigger>
              <Dropdown.Portal>
                <Dropdown.Content align="end" sideOffset={6} className="z-50 min-w-52 rounded-lg border border-border bg-surface p-1.5 shadow-lg">
                  <Dropdown.Item asChild><Link href="/profile" className={menuItem}><UserCircle className="h-4 w-4 text-ink-subtle" aria-hidden />Profile</Link></Dropdown.Item>
                  {workspaces.length > 1 && <Dropdown.Item asChild><Link href="/workspaces" className={menuItem}><ArrowLeftRight className="h-4 w-4 text-ink-subtle" aria-hidden />{MESSAGES.actions.switchWorkspace}</Link></Dropdown.Item>}
                  <Dropdown.Item onSelect={() => signOutForm.current?.requestSubmit()} className={menuItem}><LogOut className="h-4 w-4 text-ink-subtle" aria-hidden />{MESSAGES.actions.signOut}</Dropdown.Item>
                </Dropdown.Content>
              </Dropdown.Portal>
            </Dropdown.Root>
          </div>
        </header>

        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[1200px] px-4 pb-28 pt-5 focus:outline-none sm:px-6 lg:px-8 lg:pb-10 lg:pt-7">
          {children}
        </main>
      </div>

      <nav aria-label="Quick menu" className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
        <ul className="grid auto-cols-fr grid-flow-col">
          {bottomItems.map((item) => {
            const Icon = NAV_ICONS[item.icon];
            const active = isActive(item, pathname);
            return (
              <li key={item.href} className="min-w-0">
                <Link href={item.href} aria-current={active ? "page" : undefined} className={cn("relative flex min-h-16 flex-col items-center justify-center gap-1 px-0.5 text-xs", active ? "font-semibold text-primary" : "text-ink-muted")}>
                  <Icon className="h-5 w-5" aria-hidden />
                  <span className="whitespace-nowrap tracking-tight">{item.shortLabel ?? item.label}</span>
                  {!!item.count && <span className="absolute left-1/2 top-1.5 ml-1.5"><Count value={item.count} /></span>}
                </Link>
              </li>
            );
          })}
          <li>
            <Dialog.Root open={moreOpen} onOpenChange={setMoreOpen}>
              <Dialog.Trigger className="flex min-h-16 w-full flex-col items-center justify-center gap-1 text-xs text-ink-muted">
                <Menu className="h-5 w-5" aria-hidden />More
              </Dialog.Trigger>
              <Dialog.Portal>
                <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/40 lg:hidden" />
                <Dialog.Content aria-describedby={undefined} className="fixed inset-x-0 bottom-0 z-50 flex max-h-[85dvh] flex-col rounded-t-2xl bg-surface focus:outline-none lg:hidden">
                  <div className="flex items-center justify-between border-b border-border px-4 py-2">
                    <Dialog.Title className="text-base font-semibold text-ink">Menu</Dialog.Title>
                    <Dialog.Close aria-label="Close menu" className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-ink-muted hover:bg-surface-muted"><X className="h-5 w-5" aria-hidden /></Dialog.Close>
                  </div>
                  <nav aria-label="Main menu" className="overflow-y-auto px-2.5 py-3">
                    <MenuLinks items={navItems} pathname={pathname} onNavigate={close} />
                    <div className="mt-4 space-y-0.5 border-t border-border pt-3">
                      <Link href="/notifications" onClick={close} className={rowClass(pathname === "/notifications")}><Bell className="h-4 w-4" aria-hidden /><span className="flex-1">Notifications</span><Count value={unreadNotifications} /></Link>
                      <Link href="/profile" onClick={close} className={rowClass(pathname === "/profile")}><UserCircle className="h-4 w-4" aria-hidden />Profile</Link>
                      {workspaces.length > 1 && <Link href="/workspaces" onClick={close} className={rowClass(false)}><ArrowLeftRight className="h-4 w-4" aria-hidden />{MESSAGES.actions.switchWorkspace}</Link>}
                      <button type="button" onClick={() => signOutForm.current?.requestSubmit()} className={cn(rowClass(false), "w-full text-left")}><LogOut className="h-4 w-4" aria-hidden />{MESSAGES.actions.signOut}</button>
                    </div>
                  </nav>
                </Dialog.Content>
              </Dialog.Portal>
            </Dialog.Root>
          </li>
        </ul>
      </nav>
    </div>
  );
}
