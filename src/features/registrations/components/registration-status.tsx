"use client";

import * as React from "react";
import { ActionForm, Field } from "@/components/shared/kit";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { formatDisplayDate } from "@/lib/dates";
import type { Outcome, Reply } from "@/lib/outcome";
import type { LookupReply, RegistrationLookup, RegistrationStatus, RegistrationView } from "../types";

const STEPS = ["Sent", "FTSI reviews", "Approved", "Invitation sent"] as const;
const position = (v: RegistrationView) => (v.isInvited ? 4 : v.status === "approved" ? 3 : v.status === "new" ? 1 : 2);

const WORDS: Record<RegistrationStatus, { title: string; text: string }> = {
  new: { title: "We have your registration", text: "FTSI will read it and contact your Coordinator. You do not need to do anything now." },
  contacted: { title: "FTSI is reviewing your registration", text: "We will contact your Coordinator if we need anything else." },
  clarification: { title: "FTSI has a question for you", text: "Please answer below. Your review continues after that." },
  approved: { title: "Your registration is approved", text: "FTSI is preparing the invitations for your Principal and Coordinator." },
  declined: { title: "Your registration is closed", text: "FTSI cannot take it forward at this time. Please contact FTSI if you have a question." },
};

/** A school follows its own registration with its reference and a work email address. Nobody signs in. */
export function RegistrationStatusPage({ reference, check, answer }: {
  reference: string;
  check: (input: RegistrationLookup) => LookupReply | Promise<LookupReply>;
  answer: (input: RegistrationLookup & { answer: string }) => Reply;
}) {
  const [found, setFound] = React.useState<{ view: RegistrationView; by: RegistrationLookup } | null>(null);
  const look = async (by: RegistrationLookup): Promise<Outcome> => {
    const reply = await check(by);
    if (!reply.ok) return reply;
    setFound({ view: reply.view, by });
    return { ok: true, message: "Registration found." };
  };
  if (!found)
    return (
      <ActionForm submitLabel="See the status" onSubmit={(v) => look({ reference: v.text("reference"), email: v.text("email") })}>
        <Field label="Reference number" hint="You got it after sending the form, for example FTSI-1A2B3C4D."><Input name="reference" defaultValue={reference} autoComplete="off" autoCapitalize="characters" /></Field>
        <Field label="Work email" hint="The Principal's or the Coordinator's address from the form."><Input name="email" type="email" autoComplete="email" /></Field>
      </ActionForm>
    );
  const { view, by } = found;
  const at = position(view);
  const words = view.isInvited ? { title: "Your invitations are sent", text: "The Principal and the Coordinator each got a private link to open their account. Ask FTSI for a new one if it is lost." } : WORDS[view.status];
  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm text-ink-muted">{view.schoolName}, {view.reference}. Sent {formatDisplayDate(view.sentAt)}.</p>
        <h2 className="mt-1 text-xl font-semibold text-ink">{words.title}</h2>
        <p className="mt-1 text-sm text-ink">{words.text}</p>
      </div>
      {view.status !== "declined" && (
        <ol className="grid grid-cols-4 gap-1.5">
          {STEPS.map((s, i) => <li key={s} aria-current={i === at - 1 ? "step" : undefined} className={`border-t-4 pt-1.5 text-xs ${i < at ? "border-primary font-medium text-ink" : "border-surface-muted text-ink-muted"}`}>{s}<span className="sr-only">{i < at ? ", done" : ", not yet"}</span></li>)}
        </ol>
      )}
      {view.question && (
        <div className="rounded-lg border border-attention/30 bg-attention-soft p-4">
          <p className="mb-3 whitespace-pre-line text-sm font-medium text-ink">{view.question}</p>
          <ActionForm submitLabel="Send answer" onDone={() => void look(by)} onSubmit={(v) => answer({ ...by, answer: v.text("answer") })}>
            <Field label="Your answer" hint="Do not enter student names, phone numbers or email addresses."><Textarea name="answer" /></Field>
          </ActionForm>
        </div>
      )}
      <Button variant="secondary" size="sm" onClick={() => setFound(null)}>Check another registration</Button>
    </div>
  );
}
