"use client";

import { ActionForm, Field } from "@/components/shared/kit";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import type { MentorActions, Person } from "../types";

export function ProposeMentor({ school, current, mentors, today, proposeMentor }: {
  school: { id: string; name: string; sessionEndsOn: string | null };
  current: Person | null;
  mentors: Person[];
  today: string;
  proposeMentor: MentorActions["proposeMentor"];
}) {
  return (
    <Modal title={`Propose a mentor for ${school.name}`} description="The Programme Director decides every proposal." trigger={<Button size="sm" variant="secondary">{current ? "Propose change" : "Propose mentor"}</Button>}>
      {(close) => (
        <ActionForm submitLabel="Send proposal" onDone={close} onSubmit={(v) => proposeMentor({ schoolId: school.id, mentorId: v.text("mentorId"), startsOn: v.text("startsOn"), note: v.text("note") })}>
          <Field label="Mentor"><Select name="mentorId">{mentors.filter((m) => m.id !== current?.id).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</Select></Field>
          <Field label="Start date"><Input name="startsOn" type="date" min={today} max={school.sessionEndsOn ?? undefined} defaultValue={today} /></Field>
          <Field label="Handover note (optional)"><Textarea name="note" /></Field>
        </ActionForm>
      )}
    </Modal>
  );
}
