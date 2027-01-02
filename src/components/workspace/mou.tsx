"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { ActionButton, ActionForm, Facts, Field, Muted, ReasonButton, Section, StatRow } from "@/components/shared/kit";
import { PageHeader } from "@/components/shared/page-header";
import { PillarMark } from "@/components/shared/pillar-mark";
import { EmptyState, NoPermissionState } from "@/components/shared/states";
import { StatusLabel } from "@/components/shared/status-label";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { Table, Td } from "@/components/ui/table";
import { Tabs } from "@/components/ui/tabs";
import { can } from "@/lib/auth/permissions";
import { PILLARS } from "@/lib/constants/pillars";
import { addPlainDays, formatDisplayDate, formatDisplayDateTime } from "@/lib/dates";
import type { Outcome } from "@/lib/outcome";
import { MOU_PLACEHOLDERS, currentMous, mouPhase, undecidedParts, type MouPhase } from "@/lib/workspace/mou";
import { downloadMouFile, pdfProblem, storeMouFile } from "@/lib/workspace/mou-files";
import { MOU_DRAFT } from "@/lib/workspace/mou-wording";
import { schoolMember } from "@/lib/workspace/selectors";
import type { MouRecord, SchoolRecord } from "@/lib/workspace/types";
import { useToday, useWorkspace } from "./context";

/* ------------------------------------------------------------- the document */

/** Headings (#, ##), lists (-) and paragraphs. Everything is plain text, so nothing in it can run. */
function MouText({ body }: { body: string }) {
  return (
    <div className="space-y-3 text-sm leading-relaxed text-ink">
      {body.trim().split(/\n{2,}/).map((block, i) => {
        if (block.startsWith("## ")) return <h3 key={i} className="pt-2 text-base font-semibold">{block.slice(3)}</h3>;
        if (block.startsWith("# ")) return <h2 key={i} className="font-display text-xl font-semibold">{block.slice(2)}</h2>;
        if (block.startsWith("- ")) return <ul key={i} className="list-disc space-y-1 pl-5">{block.split("\n").map((l) => <li key={l}>{l.replace(/^- /, "")}</li>)}</ul>;
        return <p key={i} className="whitespace-pre-line break-words">{block}</p>;
      })}
    </div>
  );
}

/** What is printed: the text and room for two signatures. Before the Principal agrees, paper says that it is a draft. */
function MouPaper({ mou, title }: { mou: MouRecord; title: string }) {
  const isFinal = mou.status === "agreed" || mou.status === "signed";
  return (
    <Section title={title} action={isFinal && <Button size="sm" variant="secondary" className="no-print" onClick={() => window.print()}>Print or save as PDF</Button>}>
      {!isFinal && <p className="mb-3 hidden text-sm font-semibold print:block">Draft. Not for signature.</p>}
      <MouText body={mou.body} />
      {isFinal && (
        <div className="print-break-inside-avoid mt-8 grid grid-cols-2 gap-8 text-xs text-ink-muted">
          {[["Merapath Education Limited", mou.ftsiName], ["The School", mou.schoolName]].map(([side, name]) => (
            <div key={side} className="space-y-8 pt-8"><p className="border-t border-ink pt-1">Signature, {name}<br />{side}</p><p className="border-t border-ink pt-1">Date and stamp</p></div>
          ))}
        </div>
      )}
    </Section>
  );
}

function MouFiles({ mou }: { mou: MouRecord }) {
  const { isDemo } = useWorkspace();
  if (!mou.files.length) return null;
  return (
    <Section title="Signed files" description="Only the Principal and the FTSI office can open them.">
      <ul className="divide-y divide-border">
        {[...mou.files].reverse().map((f) => (
          <li key={f.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
            <div className="min-w-0"><p className="break-words text-sm font-medium text-ink">{f.kind === "final" ? "Signed by both sides" : "Signed by the school"}</p><p className="break-words text-xs text-ink-muted">{f.name}. {f.byName}, {formatDisplayDate(f.at)}</p></div>
            {isDemo ? <span className="text-xs text-ink-muted">Sample file</span> : <ActionButton size="sm" variant="secondary" onAction={() => downloadMouFile(f)}>Download</ActionButton>}
          </li>
        ))}
      </ul>
    </Section>
  );
}

function MouHistory({ mou }: { mou: MouRecord }) {
  return (
    <Section title="What happened">
      <ol className="divide-y divide-border">
        {[...mou.history].reverse().map((h, i) => <li key={`${h.at}-${i}`} className="py-2.5 first:pt-0 last:pb-0"><p className="text-sm text-ink">{h.text}</p><p className="text-xs text-ink-muted">{h.by}, {formatDisplayDateTime(h.at)}</p></li>)}
      </ol>
    </Section>
  );
}

const MouFacts = ({ mou }: { mou: MouRecord }) => (
  <Facts items={[
    ["Number", `${mou.number}, version ${mou.version}`], ["Starts", formatDisplayDate(mou.startsOn)], ["Ends", formatDisplayDate(mou.endsOn)],
    ["Signed on", mou.signedOn ? formatDisplayDate(mou.signedOn) : "Not signed"], ["Signs for the school", `${mou.schoolName}, ${mou.schoolTitle}`], ["Signs for Merapath", `${mou.ftsiName}, ${mou.ftsiTitle}`],
  ]} />
);

/** Takes one signed PDF. The office also gives the date on it, which closes the MOU. */
function SignedUpload({ mou, kind }: { mou: MouRecord; kind: "school_copy" | "final" }) {
  const { run, isDemo } = useWorkspace();
  const today = useToday();
  const send = async (file: File | null, signedOn: string): Promise<Outcome> => {
    const problem = await pdfProblem(file);
    if (problem || !file) return { ok: false, message: problem };
    const stored = isDemo ? { path: "" } : await storeMouFile(mou, file);
    if ("problem" in stored) return { ok: false, message: stored.problem };
    return run("fileMou", { id: mou.id, kind, path: stored.path, name: `${mou.number} signed${kind === "final" ? "" : " by the school"}.pdf`, ...(kind === "final" ? { signedOn } : {}) });
  };
  return (
    <ActionForm submitLabel={kind === "final" ? "Save as signed" : "Upload signed copy"} onSubmit={(v) => send(v.file("file"), v.text("signedOn"))}>
      <Field label="Signed PDF" hint={`A scan of all pages, up to 10 MB.${isDemo ? " Demo Mode does not keep the file." : ""}`}><Input name="file" type="file" accept="application/pdf,.pdf" className="h-auto min-h-11 py-2" /></Field>
      {kind === "final" && <Field label="Date of the last signature"><Input name="signedOn" type="date" max={today} defaultValue={today} /></Field>}
    </ActionForm>
  );
}

function OlderMous({ rows }: { rows: MouRecord[] }) {
  const today = useToday();
  if (!rows.length) return null;
  return (
    <Section title="Other versions" flush>
      <Table caption="Other versions" head={["Version", "Status", "Period", { label: "", right: true }]}>
        {rows.map((m) => (
          <tr key={m.id}>
            <Td className="whitespace-nowrap font-medium text-ink">{m.version}</Td><Td><StatusLabel status={mouPhase(m, today)} /></Td><Td className="whitespace-nowrap">{formatDisplayDate(m.startsOn)} to {formatDisplayDate(m.endsOn)}</Td>
            <Td right><Modal wide title={`MOU version ${m.version}`} description={m.number} trigger={<Button size="sm" variant="secondary">Read</Button>}>{() => <div className="space-y-5"><MouText body={m.body} /><MouFiles mou={m} /><MouHistory mou={m} /></div>}</Modal></Td>
          </tr>
        ))}
      </Table>
    </Section>
  );
}

/* ---------------------------------------------------------------- the school */

const SCHOOL_STEPS: Record<MouPhase, [title: string, text: string]> = {
  no_mou: ["FTSI is preparing your MOU", "You get a notification when it is ready to read."],
  draft: ["FTSI is preparing your MOU", "You get a notification when it is ready to read."],
  cancelled: ["FTSI is preparing your MOU", "You get a notification when it is ready to read."],
  changes: ["FTSI is changing the MOU", "You asked for a change. The new text comes back to you."],
  review: ["Read the MOU and answer", "Agree to the text, or say what should change. You sign it in the next step."],
  agreed: ["Sign the MOU", "Print it, sign and stamp it, then upload the scan. FTSI signs next and sends you the final copy."],
  signed: ["The MOU is signed", "You can download the signed copy below."],
  ending: ["The MOU is signed and ends soon", "FTSI will contact you about a renewal."],
  ended: ["The MOU has ended", "FTSI will contact you about a renewal."],
};

/** The Principal reads, answers, signs and keeps the MOU here. */
export function SchoolMou({ schoolId }: { schoolId: string }) {
  const { state, session, run } = useWorkspace();
  const today = useToday();
  const { open, signed, all } = currentMous(state, schoolId);
  // An office draft stays with the office. Live data leaves it out as well.
  const shown = open && open.status !== "draft" ? open : signed;
  const phase = open?.status === "draft" && !signed ? "draft" : mouPhase(shown, today);
  const [title, text] = SCHOOL_STEPS[phase];
  const mayDecide = can(session.role, "mou.decide");
  const copies = shown?.files.filter((f) => f.kind === "school_copy").length ?? 0;
  return (
    <div className="print-page max-w-3xl space-y-5">
      <div className="no-print space-y-5">
        <PageHeader title="MOU" description="The agreement between your school and Merapath." actions={shown && phase !== "review" && <StatusLabel status={phase} />} />
        {shown ? (
          <Section title={phase === "agreed" && copies ? "Waiting for FTSI to sign" : title} description={phase === "agreed" && copies ? "Your signed copy is uploaded. You do not need to do anything now." : text}>
            {phase === "review" && mayDecide && (
              <div className="flex flex-wrap gap-2">
                <Modal title="Agree to this text?" description="You agree to the wording on behalf of the school. It is binding only after both sides sign." trigger={<Button>Agree to the text</Button>}>
                  {(close) => <div className="flex justify-end gap-2"><Button variant="secondary" onClick={close}>Read it again</Button><ActionButton onAction={() => run("decideMou", { id: shown.id, agree: true })} onDone={close}>I agree</ActionButton></div>}
                </Modal>
                <ReasonButton size="default" label="Ask for a change" title="What should change?" fieldLabel="What to change" onSubmit={(note) => run("decideMou", { id: shown.id, agree: false, note })} />
              </div>
            )}
            {phase === "changes" && <p className="whitespace-pre-line text-sm text-ink"><span className="text-ink-muted">You wrote: </span>{shown.changeRequest}</p>}
            {phase === "agreed" && mayDecide && !copies && (
              <ol className="space-y-4 text-sm text-ink">
                <li><p className="mb-2 font-medium">1. Print the MOU</p><Button size="sm" variant="secondary" onClick={() => window.print()}>Print or save as PDF</Button></li>
                <li className="font-medium">2. Sign and stamp it</li>
                <li><p className="mb-2 font-medium">3. Scan it and upload the PDF</p><SignedUpload mou={shown} kind="school_copy" /></li>
              </ol>
            )}
            {phase === "agreed" && mayDecide && copies > 0 && <Modal title="Upload another scan" description="Use this if a page was missing. The earlier file is kept." trigger={<Button size="sm" variant="secondary">Upload another scan</Button>}>{() => <SignedUpload mou={shown} kind="school_copy" />}</Modal>}
            {(phase === "signed" || phase === "ending" || phase === "ended") && <MouFacts mou={shown} />}
          </Section>
        ) : <EmptyState title={title} description={text} />}
        {shown && <MouFiles mou={shown} />}
      </div>
      {shown && <MouPaper mou={shown} title="The full text" />}
      {shown && <div className="no-print space-y-5"><MouHistory mou={shown} /><OlderMous rows={all.filter((m) => m.id !== shown.id && m.status !== "draft" && m.status !== "cancelled")} /></div>}
    </div>
  );
}

/* ---------------------------------------------------------------- the office */

function MouForm({ school, from, label, onDone }: { school: SchoolRecord; from?: MouRecord; label: string; onDone: () => void }) {
  const { state, run } = useWorkspace();
  const today = useToday();
  const isRenewal = from?.status === "signed";
  const start = isRenewal ? [addPlainDays(from.endsOn, 1), today].sort()[1]! : from?.startsOn ?? today;
  const end = isRenewal || !from ? addPlainDays(`${Number(start.slice(0, 4)) + 1}${start.slice(4).replace("02-29", "02-28")}`, -1) : from.endsOn;
  const asked = school.profile?.pillars;
  return (
    <ActionForm
      submitLabel={label} onDone={onDone}
      onSubmit={(v) => run("saveMou", {
        schoolId: school.id, startsOn: v.text("startsOn"), endsOn: v.text("endsOn"), pillars: v.all("pillars").map(Number), commercialTerms: v.text("commercialTerms"),
        ftsiName: v.text("ftsiName"), ftsiTitle: v.text("ftsiTitle"), schoolName: v.text("schoolName"), schoolTitle: v.text("schoolTitle"),
      })}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Starts on"><Input name="startsOn" type="date" defaultValue={start} /></Field>
        <Field label="Ends on"><Input name="endsOn" type="date" defaultValue={end} /></Field>
      </div>
      <fieldset>
        <legend className="text-sm font-medium text-ink">Services</legend>
        <p className="mb-1 text-xs text-ink-muted">The full FTSI year covers all six pillars.{asked && ` When it registered, the school asked for ${asked.length === 6 ? "all six" : `pillar${asked.length > 1 ? "s" : ""} ${asked.join(", ")}`}.`}</p>
        {PILLARS.map((p) => <label key={p.number} className="flex min-h-11 items-center gap-3 text-sm text-ink sm:min-h-9"><input type="checkbox" name="pillars" value={p.number} defaultChecked={from ? from.pillars.includes(p.number) : true} className="h-5 w-5 accent-primary" /><PillarMark number={p.number} /></label>)}
      </fieldset>
      <Field label="Commercial terms" hint="Fees, payment dates and what is included. The school reads these exact words."><Textarea name="commercialTerms" defaultValue={from?.commercialTerms} /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Signs for the school"><Input name="schoolName" defaultValue={from?.schoolName ?? schoolMember(state, school.id, "principal")?.fullName} /></Field>
        <Field label="Position at the school"><Input name="schoolTitle" defaultValue={from?.schoolTitle ?? "Principal"} /></Field>
        <Field label="Signs for Merapath"><Input name="ftsiName" defaultValue={from?.ftsiName} /></Field>
        <Field label="Position at Merapath"><Input name="ftsiTitle" defaultValue={from?.ftsiTitle} /></Field>
      </div>
    </ActionForm>
  );
}

function PrepareMou({ school, from, label, variant }: { school: SchoolRecord; from?: MouRecord; label: string; variant?: "secondary" }) {
  return <Modal wide title={label} description={school.name} trigger={<Button size="sm" variant={variant}>{label}</Button>}>{(close) => <MouForm school={school} from={from} label="Save draft" onDone={close} />}</Modal>;
}

export function AdminMou({ schoolId }: { schoolId: string }) {
  const { state, session, run } = useWorkspace();
  const today = useToday();
  const school = state.schools.find((s) => s.id === schoolId);
  if (!school) return <NoPermissionState message="We could not find that school." backHref="/admin/mous" backLabel="Back to MOUs" />;
  const { open, signed, all } = currentMous(state, schoolId);
  const shown = open ?? signed;
  const phase = mouPhase(shown, today);
  const may = can(session.role, "mou.manage") && (school.status === "onboarding" || school.status === "active");
  const isApproved = state.mouTemplates.some((t) => t.status === "approved");
  const hasPrincipal = !!schoolMember(state, schoolId, "principal");
  const copy = shown?.files.findLast((f) => f.kind === "school_copy");
  const next: Record<MouPhase, [title: string, text: string]> = {
    no_mou: ["Prepare the MOU", "The system fills in the school's details. You read the text before anyone else sees it."],
    cancelled: ["Prepare the MOU", "The last one was cancelled."],
    draft: !isApproved ? ["The wording needs approval first", "An administrator approves it under MOUs, in the tab Wording. Then you can send this MOU."] : hasPrincipal ? ["Read the draft, then send it", "The Principal gets a notification and answers here."] : ["Waiting for the Principal to join", "The MOU can be sent after the Principal opens their account."],
    review: ["Waiting for the Principal", "They agree to the text or ask for a change."],
    changes: ["The Principal asked for a change", "Change the draft and send it again."],
    agreed: copy ? ["Sign for Merapath", "The school has uploaded its signed copy. Download it, sign it and upload the final PDF."] : ["Waiting for the school's signed copy", "If you already have the paper signed by both sides, upload it here."],
    signed: ["Signed by both sides", "Nothing to do now."],
    ending: ["Prepare the renewal", `This MOU ends on ${formatDisplayDate(shown?.endsOn)}.`],
    ended: ["Prepare the renewal", `This MOU ended on ${formatDisplayDate(shown?.endsOn)}.`],
  };
  return (
    <div className="print-page space-y-5">
      <div className="no-print space-y-5">
        <PageHeader
          title={`MOU, ${school.name}`} breadcrumbs={[{ label: "MOUs", href: "/admin/mous" }, { label: school.name }]}
          actions={<><StatusLabel status={phase} />{open && may && <ReasonButton label="Cancel this MOU" title="Cancel this MOU?" description="It stays in the history. You can prepare another one." onSubmit={(reason) => run("cancelMou", { id: open.id, reason })} />}</>}
        />
        <Section title={next[phase][0]} description={next[phase][1]}>
          {phase === "changes" && <p className="mb-4 whitespace-pre-line text-sm text-ink"><span className="text-ink-muted">The Principal wrote: </span>{shown?.changeRequest}</p>}
          {may ? (
            <div className="flex flex-wrap gap-2">
              {(phase === "no_mou" || phase === "cancelled") && <PrepareMou school={school} label="Prepare MOU" />}
              {phase === "draft" && shown && <><ActionButton size="sm" disabled={!isApproved || !hasPrincipal} onAction={() => run("sendMou", { id: shown.id })}>Send to the Principal</ActionButton><PrepareMou school={school} from={shown} label="Edit draft" variant="secondary" /></>}
              {phase === "changes" && shown && <PrepareMou school={school} from={shown} label="Change the draft" />}
              {(phase === "signed" || phase === "ending" || phase === "ended") && shown && <PrepareMou school={school} from={shown} label="Prepare renewal" variant={phase === "signed" ? "secondary" : undefined} />}
              {phase === "agreed" && shown && <div className="w-full max-w-md"><SignedUpload mou={shown} kind="final" /></div>}
            </div>
          ) : <Muted>Only the Platform Administrator and Programme Operations can change an MOU.</Muted>}
        </Section>
        {shown && <Section title="Details"><MouFacts mou={shown} /></Section>}
        {shown && <MouFiles mou={shown} />}
      </div>
      {shown && <MouPaper mou={shown} title="The full text" />}
      <div className="no-print space-y-5">{shown && <MouHistory mou={shown} />}<OlderMous rows={all.filter((m) => m.id !== shown?.id)} /></div>
    </div>
  );
}

function Wording() {
  const { state, session, run } = useWorkspace();
  const mayEdit = can(session.role, "mou.wording");
  const draft = state.mouTemplates.find((t) => t.status === "draft");
  const approved = state.mouTemplates.find((t) => t.status === "approved");
  const open = draft ? undecidedParts(draft.body) : [];
  return (
    <div className="space-y-5">
      <Section title={approved ? `Approved wording, version ${approved.version}` : "No wording is approved yet"} description={approved ? `Approved by ${approved.approvedByName ?? "an administrator"} on ${formatDisplayDate(approved.approvedAt)}. New MOUs use it.` : "MOUs can be prepared, but not sent, until Merapath has approved the wording."}>
        {approved && <Modal wide title={`Wording version ${approved.version}`} trigger={<Button size="sm" variant="secondary">Read</Button>}>{() => <MouText body={approved.body} />}</Modal>}
      </Section>
      {draft && (
        <Section title={`Draft wording, version ${draft.version}`} description={open.length ? `${open.length} ${open.length === 1 ? "part is" : "parts are"} still to be decided by Merapath.` : "Every part is decided. Ask Merapath's management or lawyer to approve it."}
          action={mayEdit && !open.length && (
            <Modal title="Approve this wording?" description="New MOUs will use it. MOUs already sent do not change." trigger={<Button size="sm">Approve wording</Button>}>
              {(close) => (
                <ActionForm submitLabel="Approve wording" onDone={close} onSubmit={(v) => run("approveMouWording", { isApprovedByMerapath: v.checked("approved") })}>
                  <label className="flex min-h-11 items-start gap-3 text-sm text-ink"><input type="checkbox" name="approved" className="mt-0.5 h-5 w-5 shrink-0 accent-primary" />Merapath has approved this legal wording.</label>
                </ActionForm>
              )}
            </Modal>
          )}>
          {open.length > 0 && <ul className="list-disc space-y-1 pl-5 text-sm text-ink">{open.map((p) => <li key={p}>{p.slice(1, -1)}</li>)}</ul>}
          {!mayEdit && <div className="mt-4"><MouText body={draft.body} /></div>}
        </Section>
      )}
      {mayEdit ? (
        <Section title={draft ? "Edit the draft" : "Write the next version"} description="Saving does not change any MOU that was already sent.">
          <ActionForm key={`${draft?.id}-${draft?.body.length}-${approved?.id}`} submitLabel="Save draft wording" onSubmit={(v) => run("saveMouWording", { body: v.text("body") })}>
            <Field label="Wording" hint="Start a heading with ## and a list line with -. Put a part that is not decided yet in [square brackets]."><Textarea name="body" rows={22} className="font-mono text-xs" defaultValue={draft?.body ?? approved?.body ?? MOU_DRAFT} /></Field>
            <details className="group text-sm text-ink"><summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 font-medium text-primary">What the system fills in<ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden /></summary><ul className="space-y-1">{Object.entries(MOU_PLACEHOLDERS).map(([k, label]) => <li key={k}><code className="text-xs">{`{{${k}}}`}</code> {label}</li>)}</ul></details>
          </ActionForm>
        </Section>
      ) : <Muted>Only the Platform Administrator can change the wording.</Muted>}
    </div>
  );
}

const FILTERS: Array<[value: string, label: string, phases: MouPhase[] | null]> = [
  ["all", "All schools", null], ["open", "Being prepared or signed", ["draft", "review", "changes", "agreed"]], ["signed", "Signed", ["signed", "ending"]], ["renew", "Ending or ended", ["ending", "ended"]], ["none", "No MOU yet", ["no_mou", "cancelled"]],
];

export function AdminMous() {
  const { state } = useWorkspace();
  const today = useToday();
  const [filter, setFilter] = React.useState("all");
  const rows = state.schools.filter((s) => s.status !== "closed").map((school) => {
    const { open, signed } = currentMous(state, school.id);
    // While a renewal is being prepared, the signed MOU is still the one in force.
    return { school, open, signed, phase: mouPhase(open ?? signed, today), signedPhase: mouPhase(signed, today) };
  });
  const phases = FILTERS.find(([v]) => v === filter)?.[2];
  const shown = rows.filter((r) => !phases || phases.includes(r.phase) || (filter !== "none" && phases.includes(r.signedPhase)));
  const n = (...list: MouPhase[]) => rows.filter((r) => list.includes(r.phase) || (list.includes("signed") && list.includes(r.signedPhase))).length;
  return (
    <div className="space-y-5">
      <PageHeader title="MOUs" description="The agreement with each school, from the first draft to the renewal." />
      <Tabs label="MOUs" items={[
        {
          value: "schools", label: "Schools", content: (
            <div className="space-y-5">
              <StatRow items={[
                { label: "Signed and in force", value: n("signed", "ending") }, { label: "Waiting for FTSI", value: n("draft", "changes") },
                { label: "Waiting for the school", value: n("review", "agreed") }, { label: "Ending or ended", value: n("ending", "ended"), tone: n("ending", "ended") ? "attention" : undefined, detail: "Renew within 60 days" },
              ]} />
              <Field label="Show" className="max-w-xs"><Select value={filter} onChange={(e) => setFilter(e.target.value)}>{FILTERS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}</Select></Field>
              <Section title="Schools" flush>
                <Table caption="MOUs by school" empty="No school matches." head={["School", "MOU", "Signed on", "Ends on"]}>
                  {shown.map(({ school, open, signed, phase }) => (
                    <tr key={school.id}>
                      <Td><Link href={`/admin/mous/${school.id}`} className="inline-flex min-h-11 items-center font-medium text-ink hover:text-primary hover:underline sm:min-h-0">{school.name}</Link></Td>
                      <Td><StatusLabel status={phase} />{open && signed && <span className="ml-1.5 text-xs text-ink-muted">Renewal</span>}</Td><Td className="whitespace-nowrap">{formatDisplayDate(signed?.signedOn)}</Td><Td className="whitespace-nowrap">{formatDisplayDate(signed?.endsOn)}</Td>
                    </tr>
                  ))}
                </Table>
              </Section>
            </div>
          ),
        },
        { value: "wording", label: "Wording", content: <Wording /> },
      ]} />
    </div>
  );
}
