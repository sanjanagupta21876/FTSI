"use client";

import * as React from "react";
import Link from "next/link";
import { ActionForm, Section, score } from "@/components/shared/kit";
import { PageHeader } from "@/components/shared/page-header";
import { StatusLabel } from "@/components/shared/status-label";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { Table, Td } from "@/components/ui/table";
import type { Reply } from "@/lib/outcome";
import { newId } from "@/lib/utils";
import type { SchoolInput, SchoolRow } from "../types";
import { SchoolFields, readSchoolFields } from "./school-fields";

type CreateSchool = (input: SchoolInput & { id: string; udiseCode: string }) => Reply;

function RegisterSchool({ createSchool }: { createSchool: CreateSchool }) {
  // The same id is sent if the form is submitted again, so a school is never registered twice.
  const [id, setId] = React.useState("");
  return (
    <Modal title="Register a school" description="The school starts in onboarding with a setup checklist." trigger={<Button size="sm" onClick={() => setId(newId())}>Register school</Button>}>
      {(close) => (
        <ActionForm submitLabel="Register school" onDone={close} onSubmit={(v) => createSchool({ ...readSchoolFields(v), id, udiseCode: v.text("udiseCode") })}>
          <SchoolFields />
        </ActionForm>
      )}
    </Modal>
  );
}

export function SchoolsPage({ schools, createSchool }: { schools: SchoolRow[]; /** Left out when this person may not register schools. */ createSchool?: CreateSchool }) {
  const [query, setQuery] = React.useState("");
  const [status, setStatus] = React.useState("all");
  const shown = schools.filter(
    (s) => (status === "all" || s.status === status) && `${s.name} ${s.city} ${s.state} ${s.board}`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <div className="space-y-6">
      <PageHeader title="Schools" description="Registration, setup and delivery status of every school." actions={createSchool && <RegisterSchool createSchool={createSchool} />} />
      <div className="flex flex-col gap-3 sm:flex-row">
        <Input aria-label="Search schools" placeholder="Search by name, city or board" value={query} onChange={(e) => setQuery(e.target.value)} className="sm:max-w-sm" />
        <Select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)} className="sm:max-w-44">
          <option value="all">All statuses</option><option value="active">Active</option><option value="onboarding">Onboarding</option><option value="paused">Paused</option>
        </Select>
      </div>
      <Section title={`${shown.length} ${shown.length === 1 ? "school" : "schools"}`} flush>
        <Table caption="Schools" empty={schools.length ? "No school matches this search." : "No schools registered yet."} head={["School", "Board", "Status", "Current stage", "Mentor", { label: "Progress", right: true }]}>
          {shown.map((s) => (
            <tr key={s.id}>
              <Td><Link href={`/admin/schools/${s.id}`} className="font-medium text-ink hover:text-primary hover:underline">{s.name}</Link><p className="text-xs">{s.city}, {s.state}</p></Td>
              <Td>{s.board}</Td><Td><StatusLabel status={s.status} /></Td><Td>{s.stage}</Td>
              <Td>{s.mentorName ?? "Not assigned"}</Td>
              <Td right className="font-medium text-ink">{score(s.progress)}</Td>
            </tr>
          ))}
        </Table>
      </Section>
    </div>
  );
}
