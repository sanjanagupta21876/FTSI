"use client";

import * as React from "react";
import Link from "next/link";
import { Section } from "@/components/shared/kit";
import { PageHeader } from "@/components/shared/page-header";
import { StatusLabel } from "@/components/shared/status-label";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Table, Td } from "@/components/ui/table";
import { formatDisplayDate } from "@/lib/dates";
import type { Registration } from "../types";

export function RegistrationsPage({ requests }: { requests: Registration[] }) {
  const [status, setStatus] = React.useState("open");
  const [query, setQuery] = React.useState("");
  const shown = requests.filter(
    (r) =>
      (status === "all" || r.status === status || (status === "open" && r.status !== "approved" && r.status !== "declined")) &&
      `${r.schoolName} ${r.city} ${r.state} ${r.reference}`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <div className="space-y-6">
      <PageHeader title="Registrations" description="Schools that registered on the public page. Contact the school, then approve or decline." />
      <div className="flex flex-col gap-3 sm:flex-row">
        <Input aria-label="Search registrations" placeholder="Search by school, city or reference" value={query} onChange={(e) => setQuery(e.target.value)} className="sm:max-w-sm" />
        <Select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)} className="sm:max-w-44">
          <option value="open">Waiting</option><option value="new">New</option><option value="contacted">Contacted</option><option value="clarification">Question sent</option><option value="approved">Approved</option><option value="declined">Declined</option><option value="all">All</option>
        </Select>
      </div>
      <Section title={`${shown.length} ${shown.length === 1 ? "registration" : "registrations"}`} flush>
        <Table caption="Registrations" empty={requests.length ? "No registration matches this filter." : "No school has registered yet."} head={["School", "Status", "Sent", "Reference"]}>
          {shown.map((r) => (
            <tr key={r.id}>
              <Td><Link href={`/admin/registrations/${r.id}`} className="font-medium text-ink hover:text-primary hover:underline">{r.schoolName}</Link><p className="text-xs">{r.city}, {r.state}</p></Td>
              <Td><StatusLabel status={r.status} /></Td><Td>{formatDisplayDate(r.sentAt)}</Td><Td>{r.reference}</Td>
            </tr>
          ))}
        </Table>
      </Section>
    </div>
  );
}
