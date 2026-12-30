"use client";

import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { PillarMark } from "@/components/shared/pillar-mark";
import { Table, Td } from "@/components/ui/table";
import { Tabs } from "@/components/ui/tabs";
import { can } from "@/lib/auth/permissions";
import { PILLARS } from "@/lib/constants/pillars";
import { ROLE_META } from "@/lib/constants/roles";
import { activeMentorId } from "@/lib/demo/selectors";
import type { DemoSchool } from "@/lib/demo/types";
import { ActionForm, ConfirmButton, Field, Section } from "@/components/shared/kit";
import { AddClubButton, PillarLeadButton } from "./school-forms";
import { useDemoSession } from "./shell";

export function ClassSections({ school, canEdit }: { school: DemoSchool; canEdit: boolean }) {
  const { run } = useDemoSession();
  return (
    <Section
      title="Class sections"
      description={`${school.studentCount} students. Only totals are stored, never names.`}
      flush
      action={canEdit && (
        <Modal title="Add a class section" trigger={<Button size="sm" variant="secondary">Add section</Button>}>
          {(close) => (
            <ActionForm submitLabel="Add section" onDone={close} onSubmit={(v) => run("addClassSection", { schoolId: school.id, grade: v.number("grade"), section: v.text("section"), girls: v.number("girls"), boys: v.number("boys") })}>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Grade"><Input name="grade" type="number" min={1} max={12} /></Field>
                <Field label="Section"><Input name="section" maxLength={1} /></Field>
                <Field label="Girls"><Input name="girls" type="number" min={0} /></Field>
                <Field label="Boys"><Input name="boys" type="number" min={0} /></Field>
              </div>
            </ActionForm>
          )}
        </Modal>
      )}
    >
      <Table caption="Class sections" empty="No class sections yet." head={["Class", { label: "Girls", right: true }, { label: "Boys", right: true }, { label: "Total", right: true }, ...(canEdit ? [{ label: "Action", right: true }] : [])]}>
        {school.classSections.map((c) => (
          <tr key={c.id}><Td className="font-medium text-ink">{c.grade}{c.section}</Td><Td right>{c.girlsCount}</Td><Td right>{c.boysCount}</Td><Td right>{c.girlsCount + c.boysCount}</Td>
            {canEdit && <Td right><ConfirmButton label="Remove" title={`Remove class ${c.grade}${c.section}?`} description="Its student totals are removed too." onConfirm={() => run("removeClassSection", { schoolId: school.id, id: c.id })} /></Td>}</tr>
        ))}
      </Table>
    </Section>
  );
}

export function SchoolTeam({ schoolId }: { schoolId: string }) {
  const { state, session } = useDemoSession();
  const school = state.schools.find((s) => s.id === schoolId);
  if (!school) return null;
  const manage = school.status === "active" && can(session.role, "team.manage");
  const name = (id?: string) => state.users.find((u) => u.id === id)?.fullName ?? "Not assigned";
  return (
    <div className="space-y-6">
      <PageHeader title="Team and classes" description={`FTSI Mentor: ${name(activeMentorId(state, schoolId))}`} />
      <Tabs
        label="Team and classes"
        items={[
          { value: "people", label: "People", content: (
            <Section title="School team" flush>
              <Table caption="School team" head={["Name", "Role"]}>
                {state.users.flatMap((u) => u.memberships.filter((m) => m.schoolId === schoolId && m.status === "active").map((m) => <tr key={m.id}><Td className="font-medium text-ink">{u.fullName}</Td><Td>{ROLE_META[m.role].label}</Td></tr>))}
              </Table>
            </Section>
          ) },
          { value: "leads", label: "Pillar leads", content: (
            <Section title="Pillar leads" flush>
              <Table caption="Pillar leads" head={["Pillar", "Lead", ...(manage ? [{ label: "Action", right: true, hidden: true }] : [])]}>
                {PILLARS.map((p) => <tr key={p.number}><Td><PillarMark number={p.number} className="font-medium" /></Td><Td>{name(school.pillarLeads.find((l) => l.pillarNumber === p.number)?.userId)}</Td>{manage && <Td right><PillarLeadButton school={school} pillarNumber={p.number} /></Td>}</tr>)}
              </Table>
            </Section>
          ) },
          { value: "clubs", label: "Clubs", content: (
            <Section title="Student clubs" action={manage && <AddClubButton schoolId={schoolId} />} flush>
              <Table caption="Student clubs" empty="No clubs yet." head={["Club", "Teacher in charge", "Meets on"]}>
                {school.clubChapters.map((c) => <tr key={c.id}><Td className="font-medium text-ink">{c.name}</Td><Td>{name(c.teacherChampionId)}</Td><Td>{c.meetingDay}</Td></tr>)}
              </Table>
            </Section>
          ) },
          { value: "classes", label: "Classes", content: <ClassSections school={school} canEdit={manage} /> },
        ]}
      />
    </div>
  );
}
