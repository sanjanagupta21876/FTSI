"use client";

import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { ActionButton, ActionForm, Facts, Field, Muted, ReasonButton, Section } from "@/components/shared/kit";
import { PageHeader } from "@/components/shared/page-header";
import { StatusLabel } from "@/components/shared/status-label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { formatDisplayDate, formatDisplayDateTime } from "@/lib/dates";
import type { Duplicate, findDuplicates } from "../duplicates";
import type { Registration, RegistrationActions } from "../types";

const Matches = ({ items, what }: { items: Duplicate[]; what: string }) =>
  items.map((d) => (
    <li key={d.href}>
      <Link href={d.href} className="font-medium text-primary hover:underline">{d.name}, {d.city}</Link>, {what}, has the same {d.reason === "code" ? "UDISE code" : "name and city"}.
    </li>
  ));

export function RegistrationPage({ request: r, duplicates, actions }: { request: Registration; duplicates: ReturnType<typeof findDuplicates>; actions: RegistrationActions }) {
  const open = r.status === "new" || r.status === "contacted";
  const sameCode = duplicates.schools.some((d) => d.reason === "code");
  const sameName = duplicates.schools.some((d) => d.reason === "name");
  const found = duplicates.schools.length + duplicates.requests.length > 0;
  return (
    <div className="space-y-6">
      <PageHeader
        title={r.schoolName}
        description={`${r.reference}, sent ${formatDisplayDate(r.sentAt)}`}
        breadcrumbs={[{ label: "Registrations", href: "/admin/registrations" }, { label: r.schoolName }]}
        actions={
          <>
            <StatusLabel status={r.status} />
            {r.status === "new" && <ActionButton size="sm" variant="secondary" onAction={() => actions.markContacted({ id: r.id })}>Mark contacted</ActionButton>}
            {open && <ReasonButton label="Decline" title="Decline this registration?" description="The reason is kept for the FTSI office. The school is not told automatically." onSubmit={(reason) => actions.decline({ id: r.id, reason })} />}
            {open && (
              <Modal title={`Approve ${r.schoolName}?`} description="This creates the school in onboarding and prepares invitations for the Principal and the Coordinator. Nothing is sent yet." trigger={<Button size="sm" disabled={sameCode}>Approve</Button>}>
                {(close) => (
                  <ActionForm submitLabel="Approve and create school" onDone={close} onSubmit={(v) => actions.approve({ id: r.id, isDifferentSchool: v.checked("different") })}>
                    {sameName && (
                      <label className="flex min-h-11 items-start gap-3 text-sm text-ink">
                        <input type="checkbox" name="different" className="mt-0.5 h-5 w-5 shrink-0 accent-primary" />
                        A school with this name and city already exists. I checked, and this is a different school.
                      </label>
                    )}
                  </ActionForm>
                )}
              </Modal>
            )}
            {r.schoolId && <Button asChild size="sm"><Link href={`/admin/schools/${r.schoolId}`}>Open school setup</Link></Button>}
          </>
        }
      />
      {open && found && (
        <div role="alert" className="flex items-start gap-3 rounded-lg border border-attention/30 bg-attention-soft px-4 py-3 text-sm text-ink">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-attention" aria-hidden />
          <div className="space-y-1">
            <p className="font-medium">This school may already be registered.</p>
            <ul className="space-y-1"><Matches items={duplicates.schools} what="already a school" /><Matches items={duplicates.requests} what="another waiting registration" /></ul>
            {sameCode && <p>It cannot be approved, because two schools cannot share a UDISE code.</p>}
          </div>
        </div>
      )}
      {r.status === "declined" && <Section title="Declined"><p className="text-sm text-ink">{r.declineReason}</p><p className="mt-1 text-xs text-ink-muted">{r.decidedBy}, {formatDisplayDate(r.decidedAt)}</p></Section>}
      <Section title="People to contact">
        <Facts items={[
          ["Coordinator", r.coordinatorName],
          ["Coordinator's phone", <a key="t" href={`tel:${r.coordinatorPhone.replace(/[^\d+]/g, "")}`} className="text-primary hover:underline">{r.coordinatorPhone}</a>],
          ["Coordinator's email", <a key="e" href={`mailto:${r.coordinatorEmail}`} className="text-primary hover:underline">{r.coordinatorEmail}</a>],
          ["Principal", r.principalName],
          ["Principal's email", <a key="p" href={`mailto:${r.principalEmail}`} className="text-primary hover:underline">{r.principalEmail}</a>],
          ["Principal agrees", r.principalAgrees ? "Yes" : "No"],
        ]} />
      </Section>
      <Section title="School and audit">
        <Facts items={[
          ["Board", r.board], ["Location", `${r.city}, ${r.state}`], ["UDISE code", r.udiseCode || "Not given"], ["Classes", `${r.lowestClass} to ${r.highestClass}`],
          ["Students, roughly", r.studentCount], ["Teachers, roughly", r.teacherCount],
          ["Audit, first choice", formatDisplayDate(r.auditDate1)], ["Audit, second choice", formatDisplayDate(r.auditDate2)], ["Note from the school", r.note],
        ]} />
      </Section>
      <Section
        title="FTSI office notes"
        action={
          <Modal title="Add a note" trigger={<Button size="sm" variant="secondary">Add note</Button>}>
            {(close) => (
              <ActionForm submitLabel="Add note" onDone={close} onSubmit={(v) => actions.addNote({ id: r.id, text: v.text("text") })}>
                <Field label="Note" hint="Only Admin and Operations can read it."><Textarea name="text" /></Field>
              </ActionForm>
            )}
          </Modal>
        }
      >
        {r.notes.length ? (
          <ul className="divide-y divide-border">{r.notes.map((n) => <li key={n.at} className="py-2.5 first:pt-0 last:pb-0"><p className="text-sm text-ink">{n.text}</p><p className="text-xs text-ink-muted">{n.by}, {formatDisplayDateTime(n.at)}</p></li>)}</ul>
        ) : <Muted>No notes yet.</Muted>}
      </Section>
    </div>
  );
}
