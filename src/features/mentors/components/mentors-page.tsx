"use client";

import Link from "next/link";
import { ActionButton, ConfirmButton, Muted, Section } from "@/components/shared/kit";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Table, Td } from "@/components/ui/table";
import { formatDisplayDate } from "@/lib/dates";
import type { MentorActions, MentorBoard } from "../types";
import { ProposeMentor } from "./propose-mentor";

export function MentorsPage({ board, may, today, actions }: { board: MentorBoard; may: { propose: boolean; decide: boolean }; today: string; actions: MentorActions }) {
  return (
    <div className="space-y-6">
      <PageHeader title="Mentor assignments" description="Operations proposes a mentor. The Programme Director decides. A mentor sees only assigned schools." />
      <Section title="Waiting for a decision">
        {board.proposals.length ? (
          <ul className="divide-y divide-border">
            {board.proposals.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div><p className="text-sm font-medium text-ink">{p.mentorName} for {p.schoolName}</p><p className="text-xs text-ink-muted">From {formatDisplayDate(p.startsOn)}. {p.note}</p></div>
                {may.decide ? (
                  <div className="flex gap-2">
                    <ConfirmButton label="Decline" title={`Decline ${p.mentorName} for ${p.schoolName}?`} onConfirm={() => actions.decideMentor({ id: p.id, approve: false })} />
                    <ActionButton size="sm" onAction={() => actions.decideMentor({ id: p.id, approve: true })}>Approve</ActionButton>
                  </div>
                ) : <Badge variant="attention">Awaiting Director</Badge>}
              </li>
            ))}
          </ul>
        ) : <Muted>No proposals are waiting.</Muted>}
      </Section>
      <Section title="Schools and mentors" flush>
        <Table caption="Schools and mentors" empty="No schools registered yet." head={["School", "Current mentor", "Since", ...(may.propose ? [{ label: "Action", right: true }] : [])]}>
          {board.schools.map((s) => (
            <tr key={s.id}>
              <Td><Link href={`/admin/schools/${s.id}`} className="font-medium text-ink hover:text-primary hover:underline">{s.name}</Link></Td>
              <Td>{s.mentor?.name ?? "Not assigned"}</Td><Td>{formatDisplayDate(s.mentor?.since)}</Td>
              {may.propose && <Td right>{s.hasProposal ? "Proposal sent" : <ProposeMentor school={s} current={s.mentor} mentors={board.mentors} today={today} proposeMentor={actions.proposeMentor} />}</Td>}
            </tr>
          ))}
        </Table>
      </Section>
      <Section title="Mentor workload" flush>
        <Table caption="Mentor workload" empty="No mentors have joined yet." head={["Mentor", "Assigned schools", { label: "Count", right: true }]}>
          {board.mentors.map((m) => {
            const own = board.schools.filter((s) => s.mentor?.id === m.id);
            return <tr key={m.id}><Td className="font-medium text-ink">{m.name}</Td><Td>{own.map((s) => s.name).join(", ") || "None"}</Td><Td right>{own.length}</Td></tr>;
          })}
        </Table>
      </Section>
    </div>
  );
}
