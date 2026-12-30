"use client";

import { ActionForm, Field, Muted, Section } from "@/components/shared/kit";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { can } from "@/lib/auth/permissions";
import { formatDisplayDate } from "@/lib/dates";
import { helpThread } from "@/lib/workspace/selectors";
import { useWorkspace } from "./context";

/** One question from the Coordinator and the mentor's answers, kept with the activity or pillar it is about. */
export function HelpThread(about: { schoolId: string; activityId?: string; pillarNumber?: number }) {
  const { state, session, run } = useWorkspace();
  if (!can(session.role, "help.view")) return null;
  const messages = helpThread(state, about);
  const active = state.schools.find((s) => s.id === about.schoolId)?.status === "active";
  const mentor = session.role === "mentor";
  const write = active && can(session.role, "help.write") && (!mentor || messages.length > 0);
  if (!messages.length && !write) return null;
  const label = mentor ? "Answer" : messages.length ? "Write again" : "Ask your mentor";
  return (
    <Section
      title="Help needed"
      action={write && (
        <Modal title={mentor ? "Answer the Coordinator" : "Ask your mentor"} trigger={<Button size="sm" variant={mentor && messages.at(-1)?.side === "school" ? "default" : "secondary"}>{label}</Button>}>
          {(close) => (
            <ActionForm submitLabel="Send" onDone={close} onSubmit={(v) => run("writeHelp", { ...about, text: v.text("text") })}>
              <Field label={mentor ? "Your answer" : "What do you need?"} hint="Do not enter student names, contact details or incident details."><Textarea name="text" maxLength={400} /></Field>
            </ActionForm>
          )}
        </Modal>
      )}
    >
      {messages.length ? (
        <ul className="space-y-3 text-sm">{messages.map((m) => <li key={m.id}><p className="text-xs text-ink-muted">{m.authorName}, {m.side === "mentor" ? "mentor" : "school"}. {formatDisplayDate(m.at)}</p><p className="mt-0.5 text-ink">{m.text}</p></li>)}</ul>
      ) : <Muted>Stuck? Your mentor answers here.</Muted>}
    </Section>
  );
}
