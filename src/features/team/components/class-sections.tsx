"use client";

import { ActionForm, ConfirmButton, Field, Section } from "@/components/shared/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Table, Td } from "@/components/ui/table";
import type { ClassSection, TeamActions } from "../types";

export function ClassSections({ schoolId, classes, canEdit, actions }: { schoolId: string; classes: ClassSection[]; canEdit: boolean; actions: Pick<TeamActions, "addClass" | "removeClass"> }) {
  return (
    <Section
      title="Class sections"
      description={`${classes.reduce((n, c) => n + c.girls + c.boys, 0)} students. Only totals are stored, never names.`}
      flush
      action={canEdit && (
        <Modal title="Add a class section" trigger={<Button size="sm" variant="secondary">Add section</Button>}>
          {(close) => (
            <ActionForm submitLabel="Add section" onDone={close} onSubmit={(v) => actions.addClass({ schoolId, grade: v.number("grade"), section: v.text("section"), girls: v.number("girls"), boys: v.number("boys") })}>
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
        {classes.map((c) => (
          <tr key={c.id}><Td className="font-medium text-ink">{c.grade}{c.section}</Td><Td right>{c.girls}</Td><Td right>{c.boys}</Td><Td right>{c.girls + c.boys}</Td>
            {canEdit && <Td right><ConfirmButton label="Remove" title={`Remove class ${c.grade}${c.section}?`} description="Its student totals are removed too." onConfirm={() => actions.removeClass({ schoolId, id: c.id })} /></Td>}</tr>
        ))}
      </Table>
    </Section>
  );
}
