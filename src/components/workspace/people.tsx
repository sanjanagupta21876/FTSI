"use client";

import * as React from "react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusLabel } from "@/components/shared/status-label";
import { ActionButton, ActionForm, ConfirmButton, Field, ReasonButton, Section } from "@/components/shared/kit";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { Table, Td } from "@/components/ui/table";
import { Tabs } from "@/components/ui/tabs";
import { readPastedPeople } from "@/features/invitations/schema";
import { can, invitableRoles } from "@/lib/auth/permissions";
import { ROLE_META, isInternalRole, type AppRole } from "@/lib/constants/roles";
import { formatDisplayDate } from "@/lib/dates";
import type { Outcome } from "@/lib/outcome";
import type { InvitationRecord } from "@/lib/workspace/types";
import { useWorkspace } from "./context";

/** Shown once, straight after inviting. The link is not kept anywhere, so it cannot be shown again later. */
export function InviteLinks({ links, onClose }: { links: NonNullable<Outcome["links"]>; onClose: () => void }) {
  const [copied, setCopied] = React.useState<string | null>(null);
  const copy = (key: string, text: string) => {
    void navigator.clipboard?.writeText(text).then(() => setCopied(key), () => setCopied(null));
  };
  return (
    <div className="space-y-4">
      <p className="text-sm text-ink">No email was sent. Copy each link and send it to that person only. A link works once, for 7 days. You cannot see it again after closing this box, but you can always make a new one.</p>
      <ul className="space-y-3">
        {links.map((l) => (
          <li key={l.url} className="rounded-md border border-border p-3">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-medium text-ink">{l.name}</p>
              <Button size="sm" variant="secondary" onClick={() => copy(l.url, l.url)}>{copied === l.url ? "Copied" : "Copy link"}<span className="sr-only"> for {l.name}</span></Button>
            </div>
            <p className="mt-1.5 select-all break-all text-xs text-ink-muted">{l.url}</p>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap justify-end gap-2">
        {links.length > 1 && <Button variant="secondary" onClick={() => copy("all", links.map((l) => `${l.name}: ${l.url}`).join("\n"))}>{copied === "all" ? "Copied" : "Copy all"}</Button>}
        <Button onClick={onClose}>Done</Button>
      </div>
    </div>
  );
}

/** Closes a dialog, or keeps it open to show links that must be shared by hand. */
function useLinks(close: () => void) {
  const [links, setLinks] = React.useState<Outcome["links"]>();
  const finish = (outcome: Outcome) => (outcome.links?.length ? setLinks(outcome.links) : close());
  return { finish, panel: links && <InviteLinks links={links} onClose={close} /> };
}

function InviteForm({ schoolId, close }: { schoolId?: string; close: () => void }) {
  const { state, session, run } = useWorkspace();
  const roles = invitableRoles(session.role).filter((r) => !schoolId || !isInternalRole(r));
  const [role, setRole] = React.useState<AppRole>("teacher");
  const { finish, panel } = useLinks(close);
  if (panel) return panel;
  return (
    <ActionForm submitLabel="Invite" onDone={finish} onSubmit={(v) => run("createInvitation", { fullName: v.text("fullName"), email: v.text("email"), role, schoolId: isInternalRole(role) ? null : schoolId ?? v.text("schoolId") })}>
      <Field label="Full name"><Input name="fullName" autoComplete="off" /></Field>
      <Field label="Email" hint="Their own work address. Never a student's."><Input name="email" type="email" autoComplete="off" /></Field>
      <Field label="Role"><Select value={role} onChange={(e) => setRole(roles.find((r) => r === e.target.value) ?? "teacher")}>{roles.map((r) => <option key={r} value={r}>{ROLE_META[r].label}</option>)}</Select></Field>
      {!isInternalRole(role) && !schoolId && <Field label="School"><Select name="schoolId">{state.schools.filter((s) => s.status !== "closed").map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>}
    </ActionForm>
  );
}

/** Invite one person. With a school, only roles in that school are offered. */
export function InvitePerson({ schoolId, label = "Invite person" }: { schoolId?: string; label?: string }) {
  return (
    <Modal title="Invite a person" description="They get a private link that works once, for 7 days." trigger={<Button size="sm">{label}</Button>}>
      {(close) => <InviteForm schoolId={schoolId} close={close} />}
    </Modal>
  );
}

function TeachersForm({ schoolId, close }: { schoolId: string; close: () => void }) {
  const { state, run } = useWorkspace();
  const [text, setText] = React.useState("");
  const { finish, panel } = useLinks(close);
  const known = new Set([
    ...state.users.filter((u) => u.memberships.some((m) => m.schoolId === schoolId && m.role === "teacher" && m.status === "active")).map((u) => u.email.toLowerCase()),
    ...state.invitations.filter((i) => i.schoolId === schoolId && i.role === "teacher" && i.status === "pending").map((i) => i.email.toLowerCase()),
  ]);
  const people = readPastedPeople(text, known);
  const ready = people.filter((p) => !p.problem);
  if (panel) return panel;
  return (
    <ActionForm
      submitLabel={ready.length ? `Invite ${ready.length} ${ready.length === 1 ? "teacher" : "teachers"}` : "Invite teachers"}
      onDone={finish}
      onSubmit={() => (ready.length ? run("inviteTeachers", { schoolId, people: ready.map(({ fullName, email }) => ({ fullName, email })) }) : { ok: false, message: "Paste at least one name and email address." })}
    >
      <Field label="Names and emails" hint="One teacher on each line: name, then email. You can paste two columns from a spreadsheet. Staff only, never students.">
        <Textarea rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder={"Asha Verma, asha.verma@school.example"} />
      </Field>
      {people.length > 0 && (
        <div aria-live="polite">
          <p className="mb-2 text-sm font-medium text-ink">{ready.length} ready{people.length > ready.length && `, ${people.length - ready.length} to fix. Lines with a problem are not invited.`}</p>
          <ul className="max-h-56 divide-y divide-border overflow-y-auto rounded-md border border-border">
            {people.map((p) => (
              <li key={p.line} className="px-3 py-2 text-sm">
                <p className="break-words text-ink">{p.fullName || `Line ${p.line}`} <span className="text-ink-muted">{p.email}</span></p>
                {p.problem && <p className="text-xs font-medium text-danger">Line {p.line}: {p.problem}</p>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </ActionForm>
  );
}

export function InviteTeachers({ schoolId }: { schoolId: string }) {
  return (
    <Modal wide title="Invite several teachers" description="Paste the list, check it, then invite everyone at once." trigger={<Button size="sm" variant="secondary">Invite several teachers</Button>}>
      {(close) => <TeachersForm schoolId={schoolId} close={close} />}
    </Modal>
  );
}

function SendAgain({ invitation }: { invitation: InvitationRecord }) {
  const { run } = useWorkspace();
  const label = invitation.status === "prepared" ? "Send" : "Send again";
  return (
    <Modal title={`${label} the invitation to ${invitation.fullName}?`} description="A new link is made. It works once, for 7 days. Any earlier link stops working." trigger={<Button size="sm" variant="secondary">{label}<span className="sr-only"> to {invitation.fullName}</span></Button>}>
      {(close) => <SendAgainBody id={invitation.id} label={label} run={run} close={close} />}
    </Modal>
  );
}
function SendAgainBody({ id, label, run, close }: { id: string; label: string; run: ReturnType<typeof useWorkspace>["run"]; close: () => void }) {
  const { finish, panel } = useLinks(close);
  return panel ?? <div className="flex justify-end"><ActionButton onAction={() => run("resendInvitation", { id })} onDone={(o) => o.ok && finish(o)}>{label}</ActionButton></div>;
}

export function InvitationTable({ schoolId }: { schoolId?: string }) {
  const { state, session, run, isDemo } = useWorkspace();
  const roles = invitableRoles(session.role);
  const rows = state.invitations.filter((i) => !schoolId || i.schoolId === schoolId);
  const place = (id: string | null) => state.schools.find((s) => s.id === id)?.name ?? "FTSI";
  return (
    <Table caption="Invitations" empty="No invitations yet." head={["Person", "Role", ...(schoolId ? [] : ["Workspace"]), "Expires", "Status", { label: "Action", right: true }]}>
      {rows.map((i) => (
        <tr key={i.id}>
          <Td><p className="font-medium text-ink">{i.fullName}</p><p className="break-all text-xs">{i.email}</p></Td>
          <Td>{ROLE_META[i.role].label}</Td>{!schoolId && <Td>{place(i.schoolId)}</Td>}<Td>{i.status === "prepared" ? "Not sent yet" : formatDisplayDate(i.expiresAt)}</Td>
          <Td><StatusLabel status={i.status} /></Td>
          <Td right>
            {["prepared", "pending", "expired"].includes(i.status) && roles.includes(i.role) && (
              <div className="flex flex-wrap justify-end gap-2">
                <ConfirmButton label="Cancel" title={`Cancel the invitation for ${i.fullName}?`} description="The person can no longer join with it." onConfirm={() => run("revokeInvitation", { id: i.id })} />
                <SendAgain invitation={i} />
                {isDemo && i.status === "pending" && <ActionButton size="sm" variant="secondary" onAction={() => run("simulateAcceptance", { id: i.id })}>Simulate acceptance</ActionButton>}
              </div>
            )}
          </Td>
        </tr>
      ))}
    </Table>
  );
}

/** Invitations of one school, for its Team page. */
export function SchoolInvitations({ schoolId }: { schoolId: string }) {
  const { state, session } = useWorkspace();
  const school = state.schools.find((s) => s.id === schoolId);
  const may = invitableRoles(session.role).length > 0 && (isInternalRole(session.role) || ["onboarding", "active"].includes(school?.status ?? ""));
  return (
    <Section title="Invitations" description="The Coordinator invites teachers and pillar leads. FTSI invites the Principal and the Coordinator." action={may && <div className="flex flex-wrap gap-2"><InviteTeachers schoolId={schoolId} /><InvitePerson schoolId={schoolId} /></div>} flush>
      <InvitationTable schoolId={schoolId} />
    </Section>
  );
}

export function PeoplePage() {
  const { state, session, run } = useWorkspace();
  const [query, setQuery] = React.useState("");
  const school = (id: string | null) => state.schools.find((s) => s.id === id)?.name ?? "FTSI";
  const people = state.users
    .flatMap((u) => [
      ...u.internalRoles.map((role) => ({ key: `${u.id}-${role}`, u, role: role as AppRole, scope: "FTSI", m: null })),
      ...u.memberships.map((m) => ({ key: m.id, u, role: m.role as AppRole, scope: school(m.schoolId), m })),
    ])
    .filter((p) => `${p.u.fullName} ${p.u.email} ${ROLE_META[p.role].label} ${p.scope}`.toLowerCase().includes(query.trim().toLowerCase()));
  const pending = state.invitations.filter((i) => ["prepared", "pending", "expired"].includes(i.status)).length;
  return (
    <div className="space-y-6">
      <PageHeader title="People and invitations" description="Staff access across FTSI and schools. Students never have accounts." actions={<InvitePerson />} />
      <Tabs
        label="People and invitations"
        items={[
          {
            value: "people", label: "People",
            content: (
              <div className="space-y-4">
                <Input aria-label="Search people" placeholder="Search by name, role or school" value={query} onChange={(e) => setQuery(e.target.value)} className="sm:max-w-sm" />
                <Section title={`${people.length} access records`} flush>
                  <Table caption="People" empty="Nobody matches this search." head={["Name", "Role", "Workspace", "Status", { label: "Action", right: true }]}>
                    {people.map(({ key, u, role, scope, m }) => (
                      <tr key={key}>
                        <Td><p className="font-medium text-ink">{u.fullName}</p><p className="text-xs">{u.email}</p></Td>
                        <Td>{ROLE_META[role].label}</Td><Td>{scope}</Td><Td><StatusLabel status={m?.status ?? "active"} /></Td>
                        <Td right>{m?.status === "active" && can(session.role, "membership.end") && <ReasonButton label="End access" title={`End access for ${u.fullName}?`} description="The person loses access to this school immediately. Their past records are kept." variant="ghost" onSubmit={(reason) => run("endMembership", { userId: u.id, membershipId: m.id, reason })} />}</Td>
                      </tr>
                    ))}
                  </Table>
                </Section>
              </div>
            ),
          },
          {
            value: "invitations", label: "Invitations", count: pending,
            content: <Section title="Invitations" description="Each person opens a private link that works once, for 7 days." flush><InvitationTable /></Section>,
          },
        ]}
      />
    </div>
  );
}
