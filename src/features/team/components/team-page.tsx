"use client";

import Link from "next/link";
import { ActionForm, Field, Section } from "@/components/shared/kit";
import { PageHeader } from "@/components/shared/page-header";
import { PillarMark } from "@/components/shared/pillar-mark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { Table, Td } from "@/components/ui/table";
import { Tabs } from "@/components/ui/tabs";
import { PILLARS } from "@/lib/constants/pillars";
import { ROLE_META } from "@/lib/constants/roles";
import { MEETING_DAYS, type Club, type SchoolTeamView, type TeamActions } from "../types";
import { ClassSections } from "./class-sections";

type Props = { team: SchoolTeamView; actions: TeamActions };

/** One person can hold two roles in a school, but appears once in a list of choices. */
const Staff = ({ team }: { team: SchoolTeamView }) =>
  [...new Map(team.people.map((p) => [p.id, p.name]))].map(([id, name]) => <option key={id} value={id}>{name}</option>);

function LeadButton({ team, actions, pillarNumber }: Props & { pillarNumber: number }) {
  return (
    <Modal title={`Lead for ${PILLARS[pillarNumber - 1]?.name}`} description="One person can lead at most two pillars." trigger={<Button size="sm" variant="ghost">Change<span className="sr-only"> lead for pillar {pillarNumber}</span></Button>}>
      {(close) => (
        <ActionForm submitLabel="Save lead" onDone={close} onSubmit={(v) => actions.setPillarLead({ schoolId: team.schoolId, pillarNumber, userId: v.text("userId") || null })}>
          <Field label="Pillar lead"><Select name="userId" defaultValue={team.leads[pillarNumber]?.id ?? ""}><option value="">Not assigned</option><Staff team={team} /></Select></Field>
        </ActionForm>
      )}
    </Modal>
  );
}

function ClubButton({ team, actions, club }: Props & { club?: Club }) {
  return (
    <Modal
      title={club ? "Edit student club" : "Add a student club"}
      description="Record the club and its teacher only, never its student members."
      trigger={club ? <Button size="sm" variant="ghost">Edit<span className="sr-only"> {club.name}</span></Button> : <Button size="sm" variant="secondary">Add club</Button>}
    >
      {(close) => (
        <ActionForm submitLabel={club ? "Save club" : "Add club"} onDone={close} onSubmit={(v) => actions.saveClub({ schoolId: team.schoolId, id: club?.id ?? null, name: v.text("name"), championId: v.text("championId"), meetingDay: v.text("day") })}>
          <Field label="Club name"><Input name="name" defaultValue={club?.name} /></Field>
          <Field label="Teacher in charge"><Select name="championId" defaultValue={club?.championId}><Staff team={team} /></Select></Field>
          <Field label="Meeting day"><Select name="day" defaultValue={club?.meetingDay}>{MEETING_DAYS.map((d) => <option key={d}>{d}</option>)}</Select></Field>
        </ActionForm>
      )}
    </Modal>
  );
}

export function TeamPage({ team, actions, canEdit, invitations, stepsLeft = 0 }: Props & { canEdit: boolean; invitations?: React.ReactNode; /** Setup steps the school has not finished. */ stepsLeft?: number }) {
  return (
    <div className="space-y-6">
      <PageHeader title="Team and classes" description={`FTSI Mentor: ${team.mentorName ?? "Not assigned"}`} actions={canEdit && stepsLeft > 0 && <Button asChild size="sm" variant="secondary"><Link href={`/school/${team.schoolId}/setup`}>Finish setup ({stepsLeft} left)</Link></Button>} />
      <Tabs
        label="Team and classes"
        items={[
          { value: "people", label: "People", content: (
            <Section title="School team" flush>
              <Table caption="School team" empty="Nobody has joined this school yet." head={["Name", "Role"]}>
                {team.people.map((p) => <tr key={p.key}><Td className="font-medium text-ink">{p.name}</Td><Td>{ROLE_META[p.role].label}</Td></tr>)}
              </Table>
            </Section>
          ) },
          ...(invitations ? [{ value: "invitations", label: "Invitations", content: invitations }] : []),
          { value: "leads", label: "Pillar leads", content: (
            <Section title="Pillar leads" flush>
              <Table caption="Pillar leads" head={["Pillar", "Lead", ...(canEdit ? [{ label: "Action", right: true, hidden: true }] : [])]}>
                {PILLARS.map((p) => <tr key={p.number}><Td><PillarMark number={p.number} className="font-medium" /></Td><Td>{team.leads[p.number]?.name ?? "Not assigned"}</Td>{canEdit && <Td right><LeadButton team={team} actions={actions} pillarNumber={p.number} /></Td>}</tr>)}
              </Table>
            </Section>
          ) },
          { value: "clubs", label: "Clubs", content: (
            <Section title="Student clubs" action={canEdit && <ClubButton team={team} actions={actions} />} flush>
              <Table caption="Student clubs" empty="No clubs yet." head={["Club", "Teacher in charge", "Meets on", ...(canEdit ? [{ label: "Action", right: true, hidden: true }] : [])]}>
                {team.clubs.map((c) => <tr key={c.id}><Td className="font-medium text-ink">{c.name}</Td><Td>{c.championName}</Td><Td>{c.meetingDay}</Td>{canEdit && <Td right><ClubButton team={team} actions={actions} club={c} /></Td>}</tr>)}
              </Table>
            </Section>
          ) },
          { value: "classes", label: "Classes", content: <ClassSections schoolId={team.schoolId} classes={team.classes} canEdit={canEdit} actions={actions} /> },
        ]}
      />
    </div>
  );
}
