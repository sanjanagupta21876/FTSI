"use client";

import * as React from "react";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { StatusLabel } from "@/components/shared/status-label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { Table, Td } from "@/components/ui/table";
import { Tabs } from "@/components/ui/tabs";
import { can } from "@/lib/auth/permissions";
import { ALL_ROLES, ROLE_META, SCHOOL_ROLES, isInternalRole, type AppRole } from "@/lib/constants/roles";
import { formatDisplayDate, formatDisplayDateTime } from "@/lib/dates";
import { QUARTER_LABELS } from "@/lib/programme-year";
import { ActionButton, ActionForm, ConfirmButton, Field, Muted, ReasonButton, Section, score } from "@/components/shared/kit";
import { useWorkspace } from "@/components/workspace/context";

function InvitePerson() {
  const { state, session, run } = useWorkspace();
  const roles = session.role === "admin" ? ALL_ROLES : SCHOOL_ROLES;
  const [role, setRole] = React.useState<AppRole>("teacher");
  return (
    <Modal title="Invite a person" description="Demo Mode records the invitation but does not send email." trigger={<Button size="sm">Invite person</Button>}>
      {(close) => (
        <ActionForm submitLabel="Record invitation" onDone={close} onSubmit={(v) => run("createInvitation", { fullName: v.text("fullName"), email: v.text("email"), role, schoolId: isInternalRole(role) ? null : v.text("schoolId") })}>
          <Field label="Full name"><Input name="fullName" autoComplete="off" /></Field>
          <Field label="Email" hint="Use a fictional address ending in .example for demonstrations."><Input name="email" type="email" autoComplete="off" /></Field>
          <Field label="Role"><Select value={role} onChange={(e) => setRole(roles.find((r) => r === e.target.value) ?? "teacher")}>{roles.map((r) => <option key={r} value={r}>{ROLE_META[r].label}</option>)}</Select></Field>
          {!isInternalRole(role) && <Field label="School"><Select name="schoolId">{state.schools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>}
        </ActionForm>
      )}
    </Modal>
  );
}

export function AdminUsers() {
  const { state, run } = useWorkspace();
  const [query, setQuery] = React.useState("");
  const school = (id: string | null) => state.schools.find((s) => s.id === id)?.name ?? "Merapath";
  const people = state.users
    .flatMap((u) => [
      ...u.internalRoles.map((role) => ({ key: `${u.id}-${role}`, u, role: role as AppRole, scope: "Merapath", m: null })),
      ...u.memberships.map((m) => ({ key: m.id, u, role: m.role as AppRole, scope: school(m.schoolId), m })),
    ])
    .filter((p) => `${p.u.fullName} ${p.u.email} ${ROLE_META[p.role].label} ${p.scope}`.toLowerCase().includes(query.trim().toLowerCase()));
  const pending = state.invitations.filter((i) => i.status === "pending").length;
  return (
    <div className="space-y-6">
      <PageHeader title="People and invitations" description="Staff access across Merapath and schools. Students never have accounts." actions={<InvitePerson />} />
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
                        <Td right>{m?.status === "active" && <ReasonButton label="End access" title={`End access for ${u.fullName}?`} description="The person loses access to this school immediately. Their past records are kept." variant="ghost" onSubmit={(reason) => run("endMembership", { userId: u.id, membershipId: m.id, reason })} />}</Td>
                      </tr>
                    ))}
                  </Table>
                </Section>
              </div>
            ),
          },
          {
            value: "invitations", label: "Invitations", count: pending,
            content: (
              <Section title="Invitations" description="In live use the invited person opens a single-use link. Here, acceptance is simulated so the next step can be shown." flush>
                <Table caption="Invitations" empty="No invitations." head={["Person", "Role", "Workspace", "Expires", "Status", { label: "Action", right: true }]}>
                  {state.invitations.map((i) => (
                    <tr key={i.id}>
                      <Td><p className="font-medium text-ink">{i.fullName}</p><p className="text-xs">{i.email}</p></Td>
                      <Td>{ROLE_META[i.role].label}</Td><Td>{school(i.schoolId)}</Td><Td>{formatDisplayDate(i.expiresAt)}</Td>
                      <Td><StatusLabel status={i.status} /></Td>
                      <Td right>
                        {i.status === "pending" && (
                          <div className="flex flex-wrap justify-end gap-2">
                            <ConfirmButton label="Revoke" title={`Revoke the invitation for ${i.fullName}?`} description="The person can no longer join with it." onConfirm={() => run("revokeInvitation", { id: i.id })} />
                            <ActionButton size="sm" variant="secondary" onAction={() => run("simulateAcceptance", { id: i.id })}>Simulate acceptance</ActionButton>
                          </div>
                        )}
                      </Td>
                    </tr>
                  ))}
                </Table>
              </Section>
            ),
          },
        ]}
      />
    </div>
  );
}

export function AdminScorecards() {
  const { state, session, run } = useWorkspace();
  const release = can(session.role, "scorecard.release");
  const name = (id: string) => state.schools.find((s) => s.id === id)?.name ?? "";
  const signed = state.scorecards.filter((s) => s.status === "signed");
  const rest = state.scorecards.filter((s) => s.status !== "signed").sort((a, b) => name(a.schoolId).localeCompare(name(b.schoolId)) || a.period.localeCompare(b.period) || a.version - b.version);
  const latest = (id: string) => {
    const row = state.scorecards.find((s) => s.id === id)!;
    return !state.scorecards.some((s) => s.schoolId === row.schoolId && s.period === row.period && s.version > row.version);
  };
  return (
    <div className="space-y-6">
      <PageHeader title="Scorecard release" description="Both the Principal and the mentor must sign before release. Released figures never change." />
      <Section title="Ready for release">
        {signed.length ? (
          <ul className="divide-y divide-border">
            {signed.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div>
                  <p className="text-sm font-medium text-ink">{name(s.schoolId)}, {QUARTER_LABELS[s.period]}</p>
                  <p className="text-xs text-ink-muted">Overall {score(s.snapshot?.overall)}. Signed by {s.principalSignedByName} and {s.mentorSignedByName}.</p>
                </div>
                <div className="flex gap-2">
                  <Button asChild size="sm" variant="secondary"><Link href={`/school/${s.schoolId}/scorecards/${s.period}`}>Review</Link></Button>
                  {release ? <ActionButton size="sm" onAction={() => run("releaseScorecard", { id: s.id })}>Release</ActionButton> : <Badge variant="attention">Awaiting Director</Badge>}
                </div>
              </li>
            ))}
          </ul>
        ) : <Muted>No signed scorecard is waiting.</Muted>}
      </Section>
      <Section title="All other scorecards" flush>
        <Table caption="All scorecards" head={["School", "Quarter", "Version", "Status", { label: "Overall", right: true }, "Released", { label: "Action", right: true }]}>
          {rest.map((s) => (
            <tr key={s.id}>
              <Td><Link href={`/school/${s.schoolId}/scorecards/${s.period}`} className="font-medium text-ink hover:text-primary hover:underline">{name(s.schoolId)}</Link></Td>
              <Td>{s.period.toUpperCase()}</Td><Td>{s.version}</Td><Td><StatusLabel status={s.status} /></Td>
              <Td right>{s.snapshot ? score(s.snapshot.overall) : "Not prepared"}</Td><Td>{formatDisplayDate(s.releasedAt)}</Td>
              <Td right>{release && s.status === "released" && latest(s.id) && <ReasonButton label="Issue correction" title={`Correct ${name(s.schoolId)} ${s.period.toUpperCase()}`} description="A new version is opened for the school. This released version is preserved unchanged." variant="ghost" onSubmit={(reason) => run("issueCorrection", { id: s.id, reason })} />}</Td>
            </tr>
          ))}
        </Table>
      </Section>
    </div>
  );
}

export function AdminSettings() {
  const { state, run } = useWorkspace();
  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader title="Settings" description="Programme rules used across every school." />
      <Section title="Programme rules" flush>
        <ul className="divide-y divide-border">
          {state.settings.map((s) => (
            <li key={s.key} className="flex flex-wrap items-start justify-between gap-3 px-5 py-4">
              <div className="min-w-0 max-w-xl">
                <p className="text-sm font-medium text-ink">{s.label}</p>
                <p className="text-xs text-ink-muted">{s.description}</p>
                <p className="mt-1.5 text-sm text-ink">{s.value}</p>
              </div>
              {s.key === "programme_version" ? (
                <Modal title={`Change ${s.label.toLowerCase()}`} trigger={<Button size="sm" variant="secondary">Change</Button>}>
                  {(close) => (
                    <ActionForm submitLabel="Save setting" onDone={close} onSubmit={(v) => run("updateSetting", { key: s.key, value: v.text("value") })}>
                      <Field label={s.label} hint="Format: year.number, for example 2026.2."><Input name="value" defaultValue={s.value} /></Field>
                    </ActionForm>
                  )}
                </Modal>
              ) : <Badge variant="neutral">Fixed in Release 1</Badge>}
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}

export function AdminAuditLog() {
  const { state } = useWorkspace();
  const [query, setQuery] = React.useState("");
  const [school, setSchool] = React.useState("all");
  const name = (id: string | null) => state.schools.find((s) => s.id === id)?.name ?? "Platform";
  const rows = state.auditLog.filter((l) => (school === "all" || l.schoolId === school) && `${l.summary} ${l.actorName} ${l.action}`.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <div className="space-y-6">
      <PageHeader title="Audit log" description="Who changed what, and when. Entries cannot be edited or removed." />
      <div className="flex flex-col gap-3 sm:flex-row">
        <Input aria-label="Search audit log" placeholder="Search by person or change" value={query} onChange={(e) => setQuery(e.target.value)} className="sm:max-w-sm" />
        <Select aria-label="Filter by school" value={school} onChange={(e) => setSchool(e.target.value)} className="sm:max-w-64"><option value="all">All schools</option>{state.schools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
      </div>
      <Section title={`${rows.length} entries`} flush>
        <Table caption="Audit log" empty="No entry matches this search." head={["When", "Person", "School", "Change"]}>
          {rows.map((l) => <tr key={l.id}><Td className="whitespace-nowrap">{formatDisplayDateTime(l.at)}</Td><Td className="whitespace-nowrap">{l.actorName}</Td><Td>{name(l.schoolId)}</Td><Td className="text-ink">{l.summary}</Td></tr>)}
        </Table>
      </Section>
    </div>
  );
}
