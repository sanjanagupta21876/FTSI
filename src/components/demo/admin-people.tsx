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
import { can } from "@/lib/auth/permissions";
import { formatDisplayDate, formatDisplayDateTime } from "@/lib/dates";
import { QUARTER_LABELS } from "@/lib/programme-year";
import { ActionButton, ActionForm, Field, Muted, ReasonButton, Section, score } from "@/components/shared/kit";
import { useWorkspace } from "@/components/workspace/context";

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

/** The weights behind every pillar score. They are a proposal until someone saves them here. */
function Weighting() {
  const { state, run } = useWorkspace();
  const w = state.weights;
  return (
    <Section title={w.confirmed ? "Progress weighting" : "Proposed weighting"} description="How a pillar's score is made. The three weights add up to 100. A prepared scorecard keeps the weights it was made with.">
      <ActionForm key={`${w.delivery}-${w.evidence}-${w.targets}`} submitLabel={w.confirmed ? "Save weighting" : "Confirm weighting"} onSubmit={(v) => run("saveWeights", { delivery: v.number("delivery"), evidence: v.number("evidence"), targets: v.number("targets") })}>
        {!w.confirmed && <p className="text-sm text-ink">Schools see the words “Proposed weighting” until you confirm.</p>}
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Activities"><Input type="number" inputMode="numeric" min={0} max={100} name="delivery" defaultValue={w.delivery} /></Field>
          <Field label="Evidence"><Input type="number" inputMode="numeric" min={0} max={100} name="evidence" defaultValue={w.evidence} /></Field>
          <Field label="Targets"><Input type="number" inputMode="numeric" min={0} max={100} name="targets" defaultValue={w.targets} /></Field>
        </div>
      </ActionForm>
    </Section>
  );
}

export function AdminSettings() {
  const { state, run, isDemo } = useWorkspace();
  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader title="Settings" description="Programme rules used across every school." />
      <Weighting />
      <Section title="Programme rules" flush>
        <ul className="divide-y divide-border">
          {state.settings.map((s) => (
            <li key={s.key} className="flex flex-wrap items-start justify-between gap-3 px-5 py-4">
              <div className="min-w-0 max-w-xl">
                <p className="text-sm font-medium text-ink">{s.label}</p>
                <p className="text-xs text-ink-muted">{s.description}</p>
                <p className="mt-1.5 text-sm text-ink">{s.value}</p>
              </div>
              {isDemo && s.key === "programme_version" ? (
                <Modal title={`Change ${s.label.toLowerCase()}`} trigger={<Button size="sm" variant="secondary">Change</Button>}>
                  {(close) => (
                    <ActionForm submitLabel="Save setting" onDone={close} onSubmit={(v) => run("updateSetting", { key: s.key, value: v.text("value") })}>
                      <Field label={s.label} hint="Format: year.number, for example 2026.2."><Input name="value" defaultValue={s.value} /></Field>
                    </ActionForm>
                  )}
                </Modal>
              ) : <Badge variant="neutral">Fixed</Badge>}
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
