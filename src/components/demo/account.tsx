"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Bell } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ROLE_META } from "@/lib/constants/roles";
import { formatDisplayDateTime } from "@/lib/dates";
import { homePath, listPersonas, type Persona } from "@/lib/demo/selectors";
import { useDemo } from "@/lib/demo/store";
import { cn } from "@/lib/utils";
import { ActionForm, Facts, Field, PageSkeleton, Section, announce } from "@/components/shared/kit";
import { useDemoSession } from "./shell";

/** Demo sign-in. There are no passwords: each account is a fictional person with one role. */
export function DemoSignIn() {
  const { state, isReady, enter } = useDemo();
  const router = useRouter();
  const next = useSearchParams().get("next");
  if (!isReady) return <PageSkeleton />;

  const personas = listPersonas(state);
  const groups = [...new Set(personas.map((p) => p.group))];
  const open = (p: Persona) => {
    const session = { userId: p.userId, role: p.role, schoolId: p.schoolId };
    // Only same-site paths are followed. Access to the page is still checked after it opens.
    if (enter(session)) router.push(next && /^\/(?!\/)/.test(next) && !next.includes("\\") ? next : homePath(session));
  };
  const list = (items: Persona[]) => (
    <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
      {items.map((p) => (
        <li key={p.id}>
          <button type="button" onClick={() => open(p)} className="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-primary-soft">
            <span className="min-w-0">
              <span className="block text-sm font-medium text-ink">{p.label}</span>
              <span className="block truncate text-xs text-ink-muted">{p.name}</span>
            </span>
            <span className="shrink-0 text-xs font-medium text-primary">Sign in</span>
          </button>
        </li>
      ))}
    </ul>
  );
  const [merapath, first, ...others] = groups;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-ink">Choose a demo account</h1>
        <p className="mt-1 text-sm text-ink-muted">No password is needed. Every person and school here is fictional.</p>
      </div>
      {[merapath, first].map((g) => g && (
        <section key={g} aria-label={g} className="space-y-2">
          <h2 className="text-sm font-semibold text-ink">{g}</h2>
          {list(personas.filter((p) => p.group === g))}
        </section>
      ))}
      {others.length > 0 && (
        <details className="space-y-2">
          <summary className="cursor-pointer text-sm font-medium text-primary">Accounts in other schools</summary>
          <div className="space-y-4 pt-3">
            {others.map((g) => (
              <section key={g} aria-label={g} className="space-y-2">
                <h2 className="text-sm font-semibold text-ink">{g}</h2>
                {list(personas.filter((p) => p.group === g))}
              </section>
            ))}
          </div>
        </details>
      )}
      <p className="text-sm text-ink-muted">
        Presenting? Follow the <Link href="/demo" className="font-medium text-primary hover:underline">demo guide</Link>.
      </p>
    </div>
  );
}

export function DemoProfile() {
  const { state, session, user, run } = useDemoSession();
  const school = state.schools.find((s) => s.id === session.schoolId);
  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="Profile" description="Your details and access in this demonstration." />
      <Section title="Access">
        <Facts items={[["Role", ROLE_META[session.role].label], ["Scope", school?.name ?? ROLE_META[session.role].scope], ["Email", user.email]]} />
      </Section>
      <Section title="Personal details" description="Shown to colleagues in your workspace.">
        <ActionForm
          submitLabel="Save profile"
          onSubmit={(v) => run("updateProfile", { fullName: v.text("fullName"), phone: v.text("phone"), digestEnabled: v.checked("digest") })}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name"><Input name="fullName" defaultValue={user.fullName} autoComplete="off" /></Field>
            <Field label="Work phone (optional)"><Input name="phone" type="tel" defaultValue={user.phone} autoComplete="off" /></Field>
          </div>
          <label className="flex items-start gap-2.5 text-sm text-ink">
            <input type="checkbox" name="digest" defaultChecked={user.digestEnabled} className="mt-0.5 h-4 w-4 accent-primary" />
            <span>Daily email summary<span className="block text-xs text-ink-muted">This saves the preference only. Demo Mode never sends email.</span></span>
          </label>
        </ActionForm>
      </Section>
      <Section title="Two-step verification">
        <p className="text-sm text-ink-muted">
          {ROLE_META[session.role].requiresMfa
            ? "In live use this role must verify with an authenticator app at every sign-in. Demo accounts have no password or authenticator."
            : "Optional for school staff in live use. Demo accounts have no password or authenticator."}
        </p>
      </Section>
    </div>
  );
}

export function DemoNotifications() {
  const { state, user, run } = useDemoSession();
  const items = state.notifications.filter((n) => n.userId === user.id);
  const unread = items.filter((n) => !n.readAt).length;
  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader
        title="Notifications"
        description="In-app messages for this demo account. No email or text message is sent."
        actions={unread > 0 && <Button variant="secondary" size="sm" onClick={() => announce(run("markNotificationsRead", {}))}>Mark all as read</Button>}
      />
      {items.length === 0 ? (
        <EmptyState icon={<Bell className="h-5 w-5" />} title="You are up to date" description="Approvals, returned work and releases that concern you will appear here." />
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
          {items.map((n) => (
            <li key={n.id} className={cn("flex flex-wrap items-center justify-between gap-3 px-4 py-3", !n.readAt && "bg-primary-soft/50")}>
              <div className="min-w-0">
                <Link href={n.path} onClick={() => !n.readAt && run("markNotificationsRead", { id: n.id })} className="text-sm font-medium text-ink hover:text-primary hover:underline">{n.title}</Link>
                <p className="mt-0.5 text-xs text-ink-muted">{formatDisplayDateTime(n.createdAt)}</p>
              </div>
              <div className="flex items-center gap-2">
                {n.priority === "high" && !n.readAt && <Badge variant="attention">Action needed</Badge>}
                {!n.readAt && <Button variant="ghost" size="sm" onClick={() => announce(run("markNotificationsRead", { id: n.id }))}>Mark as read</Button>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
