"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { ActionButton, ActionForm, Facts, Field, Muted, ReasonButton, Section } from "@/components/shared/kit";
import { PageHeader } from "@/components/shared/page-header";
import { StatusLabel } from "@/components/shared/status-label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { formatDisplayDate, formatDisplayDateTime } from "@/lib/dates";
import { InviteLinks } from "@/components/workspace/people";
import type { Outcome } from "@/lib/outcome";
import { ProfileFacilities, ProfileSchool, ProfileSurvey, ProfileWishes, SURVEY_NOTE } from "./profile-facts";
import type { Duplicate, findDuplicates } from "../duplicates";
import type { Registration, RegistrationActions, RegistrationEvent } from "../types";

const EVENTS: Record<RegistrationEvent["kind"], string> = { contacted: "Marked as contacted", question: "Question to the school", answer: "Answer from the school", approved: "Approved", declined: "Declined" };

const Matches = ({ items, what }: { items: Duplicate[]; what: string }) =>
  items.map((d) => (
    <li key={d.href}>
      <Link href={d.href} className="font-medium text-primary hover:underline">{d.name}, {d.city}</Link>, {what}, has the same {d.reason === "code" ? "UDISE code" : "name and city"}.
    </li>
  ));

export function RegistrationPage({ request: r, duplicates, actions }: { request: Registration; duplicates: ReturnType<typeof findDuplicates>; actions: RegistrationActions }) {
  // Kept here, because approving closes the dialog that asked for the links.
  const [links, setLinks] = React.useState<Outcome["links"]>();
  const open = r.status !== "approved" && r.status !== "declined";
  const question = r.history.findLast((h) => h.kind === "question");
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
            {open && (
              <Modal title="Ask the school a question" description="The school answers on the public page Check your registration. Its Coordinator gets an email when email is set up." trigger={<Button size="sm" variant="secondary">Ask a question</Button>}>
                {(close) => (
                  <ActionForm submitLabel="Send question" onDone={close} onSubmit={(v) => actions.ask({ id: r.id, question: v.text("question") })}>
                    <Field label="Question" hint="The school reads these exact words."><Textarea name="question" /></Field>
                  </ActionForm>
                )}
              </Modal>
            )}
            {open && <ReasonButton label="Decline" title="Decline this registration?" description="The reason is kept for the FTSI office. The school is not told automatically." onSubmit={(reason) => actions.decline({ id: r.id, reason })} />}
            {open && (
              <Modal title={`Approve ${r.schoolName}?`} description="This creates the school in onboarding. The MOU comes after the Principal has joined." trigger={<Button size="sm" disabled={sameCode}>Approve</Button>}>
                {(close) => (
                  <ActionForm submitLabel="Approve and create school" onDone={(outcome) => { setLinks(outcome.links); close(); }} onSubmit={(v) => actions.approve({ id: r.id, isDifferentSchool: v.checked("different"), sendInvitations: v.checked("send") })}>
                    <label className="flex min-h-11 items-start gap-3 text-sm text-ink">
                      <input type="checkbox" name="send" defaultChecked className="mt-0.5 h-5 w-5 shrink-0 accent-primary" />
                      <span>Invite {r.principalName} and {r.coordinatorName} now. <span className="text-ink-muted">Each gets a private link to open their account. You can also do this later from People and invitations.</span></span>
                    </label>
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
      {links && <Section title="Share the invitation links"><InviteLinks links={links} onClose={() => setLinks(undefined)} /></Section>}
      {r.status === "clarification" && question && <Section title="Waiting for the school's answer" description={`Asked ${formatDisplayDate(question.at)} by ${question.by ?? "FTSI office"}`}><p className="whitespace-pre-line text-sm text-ink">{question.text}</p></Section>}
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
      {r.profile && (
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <Section title="What the school wants"><ProfileWishes profile={r.profile} /></Section>
          <Section title="Short survey" description={SURVEY_NOTE}><ProfileSurvey profile={r.profile} /></Section>
        </div>
      )}
      <Section title="School and audit">
        <Facts items={[
          ["Board", r.board], ["Location", `${r.city}, ${r.state}`], ["UDISE code", r.udiseCode || "Not given"], ["Classes", `${r.lowestClass} to ${r.highestClass}`],
          ["Students, roughly", r.studentCount], ["Teachers, roughly", r.teacherCount],
          ["Audit, first choice", formatDisplayDate(r.auditDate1)], ["Audit, second choice", formatDisplayDate(r.auditDate2)], ["Note from the school", r.note],
        ]} />
        {r.profile && <div className="mt-5 border-t border-border pt-5"><ProfileSchool profile={r.profile} /></div>}
      </Section>
      {r.profile && <Section title="Facilities"><ProfileFacilities profile={r.profile} /></Section>}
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
      <Section title="What happened">
        <ol className="divide-y divide-border">
          {[...r.history].reverse().map((h, i) => (
            <li key={`${h.at}-${i}`} className="py-2.5 first:pt-0"><p className="text-sm font-medium text-ink">{EVENTS[h.kind]}</p>{h.text && <p className="whitespace-pre-line text-sm text-ink">{h.text}</p>}<p className="text-xs text-ink-muted">{h.by ?? r.schoolName}, {formatDisplayDateTime(h.at)}</p></li>
          ))}
          <li className="py-2.5 first:pt-0 last:pb-0"><p className="text-sm font-medium text-ink">Registration sent</p><p className="text-xs text-ink-muted">{r.schoolName}, {formatDisplayDateTime(r.sentAt)}</p></li>
        </ol>
      </Section>
    </div>
  );
}
