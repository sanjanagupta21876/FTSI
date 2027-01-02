"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, ChevronDown, Circle } from "lucide-react";
import { ActionButton, ActionForm, EvidenceLink, Facts, Field, Muted, ReasonButton, Section } from "@/components/shared/kit";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/states";
import { StatusLabel } from "@/components/shared/status-label";
import { TaskList, type TaskItem } from "@/components/shared/task-list";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { Tabs } from "@/components/ui/tabs";
import { can } from "@/lib/auth/permissions";
import { ROLE_META, SCHOOL_ROLES } from "@/lib/constants/roles";
import { addPlainDays, formatDisplayDateTime } from "@/lib/dates";
import { INDUCTION, indiaParts, isJoiningLate, joiningSteps, partsRead, schoolSessions, sessionPeople } from "@/lib/workspace/induction";
import type { InductionPart, OrientationRecord, SchoolRecord } from "@/lib/workspace/types";
import { cn } from "@/lib/utils";
import { useToday, useWorkspace } from "./context";

const Tick = ({ done }: { done: boolean }) => (done ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" aria-label="Done" /> : <Circle className="mt-0.5 h-5 w-5 shrink-0 text-ink-subtle" aria-label="Not done" />);

/* ------------------------------------------------------- onboarding progress */

/** The seven steps from the first account to the approved year plan. */
export function JoiningList({ school }: { school: SchoolRecord }) {
  const { state } = useWorkspace();
  const steps = joiningSteps(state, school);
  const done = steps.filter((s) => s.isDone).length;
  return (
    <Section title="Onboarding progress" description={`${done} of ${steps.length} steps done. The order is a guide, so you can work on several at once.`}>
      <ol className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {steps.map((s) => <li key={s.key} className="flex items-start gap-2.5"><Tick done={s.isDone} /><div className="min-w-0"><p className="text-sm font-medium text-ink">{s.title}</p><p className="text-xs text-ink-muted">{s.detail}</p></div></li>)}
      </ol>
    </Section>
  );
}

/** What this person does first, while the school is still being set up. */
export function StartHere({ schoolId }: { schoolId: string }) {
  const { state, session } = useWorkspace();
  const base = `/school/${schoolId}`;
  const items: TaskItem[] = [];
  const mou = session.role === "principal" && state.mous.find((m) => m.schoolId === schoolId && (m.status === "review" || (m.status === "agreed" && !m.files.length)));
  if (mou) items.push({ id: mou.id, title: mou.status === "review" ? "Read the MOU and answer" : "Sign the MOU and upload it", detail: "The agreement between your school and Merapath", href: `${base}/mou` });
  const read = partsRead(state, schoolId, session.userId).size;
  if (can(session.role, "induction.take") && read < INDUCTION.length) items.push({ id: "induction", title: "Do the online induction", detail: `${read} of ${INDUCTION.length} parts read. About 10 minutes in all`, href: `${base}/induction`, action: read ? "Continue" : "Start" });
  const next = schoolSessions(state, session, schoolId).filter((o) => o.status === "scheduled" && indiaParts(o.startsAt).on >= state.today && !state.orientationSeats.some((s) => s.sessionId === o.id && s.userId === session.userId)).sort((a, b) => a.startsAt.localeCompare(b.startsAt))[0];
  if (next && can(session.role, "induction.take")) items.push({ id: next.id, title: `Join: ${next.title}`, detail: formatDisplayDateTime(next.startsAt), href: `${base}/induction?tab=sessions`, action: "Join" });
  return items.length ? <Section title="Start here"><TaskList items={items} empty="" /></Section> : null;
}

/* ----------------------------------------------------------------- induction */

function InductionParts({ schoolId }: { schoolId: string }) {
  const { state, session, run } = useWorkspace();
  const mayTake = can(session.role, "induction.take");
  const read = partsRead(state, schoolId, session.userId);
  const [open, setOpen] = React.useState<InductionPart | null>(() => INDUCTION.find((p) => !read.has(p.key))?.key ?? null);
  /** Brings the next part to the top, so a phone shows its first lines and no message covers its button. */
  const openNext = (after: InductionPart) => {
    const next = INDUCTION.find((x) => x.key !== after && !read.has(x.key))?.key ?? null;
    setOpen(next);
    requestAnimationFrame(() => document.getElementById(next ? `start-${next}` : "induction-top")?.scrollIntoView({ block: "start" }));
  };
  return (
    <div id="induction-top" className="scroll-mt-28 space-y-4">
      {mayTake && (read.size === INDUCTION.length
        ? <p role="status" className="rounded-md border border-success/25 bg-success-soft px-4 py-3 text-sm text-ink">You have finished the induction. You can read any part again.</p>
        : <Muted>{read.size} of {INDUCTION.length} parts read. Each takes one or two minutes.</Muted>)}
      <ol className="space-y-3">
        {INDUCTION.map((p, i) => {
          const isOpen = open === p.key;
          const isRead = read.has(p.key);
          return (
            <li key={p.key} id={`start-${p.key}`} className="min-w-0 scroll-mt-28 rounded-lg border border-border bg-surface">
              <button type="button" aria-expanded={isOpen} aria-controls={`part-${p.key}`} onClick={() => setOpen(isOpen ? null : p.key)} className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left">
                {mayTake && (isRead ? <CheckCircle2 className="h-5 w-5 shrink-0 text-success" aria-hidden /> : <Circle className="h-5 w-5 shrink-0 text-ink-subtle" aria-hidden />)}
                <span className="min-w-0 flex-1 text-sm font-semibold text-ink">{i + 1}. {p.title}{mayTake && <span className="sr-only">, {isRead ? "read" : "not read"}</span>}</span>
                <ChevronDown className={cn("h-4 w-4 shrink-0 text-ink-muted transition-transform", isOpen && "rotate-180")} aria-hidden />
              </button>
              {isOpen && (
                <div id={`part-${p.key}`} className="space-y-4 border-t border-border p-4">
                  <p className="text-sm text-ink">{p.intro}</p>
                  <dl className="space-y-3">{p.points.map(([t, text]) => <div key={t}><dt className="text-sm font-medium text-ink">{t}</dt><dd className="text-sm text-ink-muted">{text}</dd></div>)}</dl>
                  {p.note && <p className="text-xs text-ink-muted">{p.note}</p>}
                  {mayTake && !isRead && <div className="flex justify-end"><ActionButton onAction={() => run("finishInductionPart", { schoolId, part: p.key })} onDone={(o) => o.ok && openNext(p.key)}>I have read this</ActionButton></div>}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/* ------------------------------------------------------------- live sessions */

const length = (minutes: number) => (minutes < 60 ? `${minutes} minutes` : minutes % 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${minutes / 60} ${minutes === 60 ? "hour" : "hours"}`);

function SessionText({ o }: { o: OrientationRecord }) {
  return (
    <div className="space-y-3 text-sm text-ink">
      <p className="whitespace-pre-line">{o.about}</p>
      {o.agenda && <div><p className="font-medium">Agenda</p><ul className="list-disc pl-5">{o.agenda.split("\n").filter(Boolean).map((l) => <li key={l}>{l}</li>)}</ul></div>}
      {(o.recordingUrl || o.materials.length > 0) && (
        <ul className="space-y-1">
          {o.recordingUrl && <li>Recording: <EvidenceLink url={o.recordingUrl} /></li>}
          {o.materials.map((m) => <li key={m.url}>{m.label}: <EvidenceLink url={m.url} /></li>)}
        </ul>
      )}
    </div>
  );
}

function SchoolSessions({ schoolId }: { schoolId: string }) {
  const { state, session, run } = useWorkspace();
  const mayTake = can(session.role, "induction.take");
  const rows = schoolSessions(state, session, schoolId).filter((o) => o.status !== "cancelled");
  const seat = (o: OrientationRecord) => state.orientationSeats.find((s) => s.sessionId === o.id && s.schoolId === schoolId && s.userId === session.userId);
  const coming = rows.filter((o) => o.status === "scheduled").sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const past = rows.filter((o) => o.status === "held").sort((a, b) => b.startsAt.localeCompare(a.startsAt));
  if (!rows.length) return <EmptyState title="No live session is planned" description="FTSI plans the orientation sessions. You get a notification with the date." />;
  return (
    <div className="space-y-5">
      {coming.map((o) => (
        <Section key={o.id} title={o.title} description={`${formatDisplayDateTime(o.startsAt)}, ${length(o.minutes)}. Led by ${o.host}.`}>
          <SessionText o={o} />
          {mayTake && (indiaParts(o.startsAt).on < state.today ? <p className="mt-4 text-sm text-ink-muted">This session is over. FTSI is recording who came.</p> : seat(o) ? (
            <div className="mt-4 flex flex-wrap items-center gap-3 rounded-md bg-surface-subtle px-3 py-2.5 text-sm text-ink">
              <span>You are on the list. Meeting link: <EvidenceLink url={o.meetingUrl} /></span>
              <ActionButton size="sm" variant="ghost" onAction={() => run("joinOrientation", { schoolId, id: o.id, join: false })}>I cannot come</ActionButton>
            </div>
          ) : <div className="mt-4"><ActionButton onAction={() => run("joinOrientation", { schoolId, id: o.id, join: true })}>I will join</ActionButton></div>)}
        </Section>
      ))}
      {past.map((o) => {
        const mine = seat(o);
        return (
          <Section key={o.id} title={o.title} description={`Held on ${formatDisplayDateTime(o.startsAt)}. ${mayTake ? (mine?.attended ? "You attended." : "You did not attend.") : ""}`}>
            <SessionText o={o} />
            {mine?.attended && (mine.rating
              ? <p className="mt-4 text-sm text-ink-muted">Your rating: {mine.rating} of 5.{mine.feedback && ` ${mine.feedback}`}</p>
              : (
                <div className="mt-4 border-t border-border pt-4">
                  <ActionForm submitLabel="Send feedback" submitVariant="secondary" onSubmit={(v) => run("rateOrientation", { schoolId, id: o.id, rating: v.number("rating"), feedback: v.text("feedback") })}>
                    <Field label="How useful was it?"><Select name="rating" defaultValue=""><option value="">Choose</option>{[["5", "5, very useful"], ["4", "4"], ["3", "3"], ["2", "2"], ["1", "1, not useful"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></Field>
                    <Field label="What should we change? (optional)"><Textarea name="feedback" /></Field>
                  </ActionForm>
                </div>
              ))}
          </Section>
        );
      })}
    </div>
  );
}

export function SchoolInduction({ schoolId }: { schoolId: string }) {
  const { state, session } = useWorkspace();
  const school = state.schools.find((s) => s.id === schoolId)!;
  const tab = useSearchParams().get("tab") ?? undefined;
  const seesProgress = session.role !== "teacher" && session.role !== "pillar_lead";
  return (
    <div className="max-w-3xl space-y-5">
      <PageHeader title="Induction" description="Learn how FTSI works, then join a live session to ask your questions." />
      {seesProgress && joiningSteps(state, school).some((s) => !s.isDone) && <JoiningList school={school} />}
      <Tabs label="Induction" initial={tab} items={[
        { value: "parts", label: "Online induction", content: <InductionParts schoolId={schoolId} /> },
        { value: "sessions", label: "Live sessions", content: <SchoolSessions schoolId={schoolId} /> },
      ]} />
    </div>
  );
}

/* ---------------------------------------------------------------- the office */

export function AdminOnboarding() {
  const { state } = useWorkspace();
  const [all, setAll] = React.useState(false);
  const rows = state.schools.filter((s) => s.status === "onboarding" || s.status === "active").map((school) => ({ school, steps: joiningSteps(state, school), isLate: isJoiningLate(state, school) }));
  const shown = rows.filter((r) => all || r.steps.some((s) => !s.isDone));
  return (
    <div className="space-y-5">
      <PageHeader title="Onboarding progress" description="Seven steps from the first account to the approved year plan." />
      <label className="flex min-h-11 items-center gap-3 text-sm text-ink"><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} className="h-5 w-5 accent-primary" />Also show schools that finished</label>
      {!shown.length && <EmptyState title="Every school has finished" description="A new school appears here when its registration is approved." />}
      <div className="grid items-start gap-5 lg:grid-cols-2">
        {shown.map(({ school, steps, isLate }) => {
          const next = steps.find((s) => !s.isDone);
          return (
            <Section key={school.id} title={school.name} description={`${steps.filter((s) => s.isDone).length} of ${steps.length} steps. ${isLate ? "Joined more than 30 days ago." : ""}`} action={<Button asChild size="sm" variant="secondary"><Link href={`/admin/schools/${school.id}`}>Open</Link></Button>}>
              {next && <p className="mb-3 text-sm text-ink"><span className="text-ink-muted">Next: </span><span className="font-medium">{next.title}</span></p>}
              <ol className="space-y-2">{steps.map((s) => <li key={s.key} className="flex items-start gap-2.5"><Tick done={s.isDone} /><div className="min-w-0"><p className="text-sm text-ink">{s.title}</p><p className="text-xs text-ink-muted">{s.detail}</p></div></li>)}</ol>
            </Section>
          );
        })}
      </div>
    </div>
  );
}

function PlanSession({ o }: { o?: OrientationRecord }) {
  const { state, run } = useWorkspace();
  const today = useToday();
  const at = o ? indiaParts(o.startsAt) : { on: addPlainDays(today, 7), at: "15:00" };
  const label = o ? "Edit" : "Plan a session";
  return (
    <Modal wide title={o ? "Edit session" : "Plan a live session"} description={o ? "If the time changes, everyone it is for is told." : "The people it is for get a notification."} trigger={<Button size="sm" variant={o ? "secondary" : "default"}>{label}</Button>}>
      {(close) => (
        <ActionForm submitLabel={o ? "Save session" : "Plan session"} onDone={close} onSubmit={(v) => run("saveOrientation", {
          ...(o ? { id: o.id } : {}), schoolId: o ? o.schoolId ?? "" : v.text("schoolId"), title: v.text("title"), about: v.text("about"), agenda: v.text("agenda"), host: v.text("host"),
          on: v.text("on"), at: v.text("at"), minutes: v.number("minutes"), meetingUrl: v.text("meetingUrl"), audience: v.all("audience"),
        })}>
          <Field label="Title"><Input name="title" defaultValue={o?.title} /></Field>
          {!o && <Field label="Schools"><Select name="schoolId" defaultValue=""><option value="">Every school</option>{state.schools.filter((s) => s.status === "onboarding" || s.status === "active").map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>}
          <fieldset>
            <legend className="text-sm font-medium text-ink">Who it is for</legend>
            <div className="grid sm:grid-cols-2">{SCHOOL_ROLES.map((r) => <label key={r} className="flex min-h-11 items-center gap-3 text-sm text-ink"><input type="checkbox" name="audience" value={r} defaultChecked={o ? o.audience.includes(r) : r === "principal" || r === "coordinator"} className="h-5 w-5 accent-primary" />{ROLE_META[r].label}</label>)}</div>
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Date"><Input name="on" type="date" min={today} defaultValue={at.on} /></Field>
            <Field label="Start time (India)"><Input name="at" type="time" defaultValue={at.at} /></Field>
            <Field label="Length in minutes"><Input name="minutes" type="number" inputMode="numeric" min={15} max={480} defaultValue={o?.minutes ?? 60} /></Field>
          </div>
          <Field label="Meeting link" hint="Create the meeting in your own tool, for example Google Meet or Zoom, and paste its link."><Input name="meetingUrl" type="url" placeholder="https://" defaultValue={o?.meetingUrl} /></Field>
          <Field label="Who leads it"><Input name="host" defaultValue={o?.host} /></Field>
          <Field label="What it covers"><Textarea name="about" defaultValue={o?.about} /></Field>
          <Field label="Agenda (optional)" hint="One point on each line."><Textarea name="agenda" defaultValue={o?.agenda} /></Field>
        </ActionForm>
      )}
    </Modal>
  );
}

function RecordSession({ o }: { o: OrientationRecord }) {
  const { state, run } = useWorkspace();
  const seats = state.orientationSeats.filter((s) => s.sessionId === o.id);
  const people = sessionPeople(state, o);
  // Someone who said they would come and has changed role since is still listed.
  const extra = seats.filter((s) => !people.some((p) => p.user.id === s.userId && p.school.id === s.schoolId)).flatMap((s) => {
    const school = state.schools.find((x) => x.id === s.schoolId);
    const user = state.users.find((x) => x.id === s.userId);
    return school && user ? [{ school, user }] : [];
  });
  const rows = [...people, ...extra].sort((a, b) => a.school.name.localeCompare(b.school.name));
  const isHeld = o.status === "held";
  return (
    <Modal wide title={isHeld ? "Change the record" : "Record the session"} description={o.title} trigger={<Button size="sm" variant={isHeld ? "secondary" : "default"}>{isHeld ? "Change the record" : "Record attendance"}</Button>}>
      {(close) => (
        <ActionForm submitLabel="Save record" onDone={close} onSubmit={(v) => run("recordOrientation", {
          id: o.id, recordingUrl: v.text("recordingUrl"),
          attended: v.all("came").map((x) => { const [schoolId = "", userId = ""] = x.split("|"); return { schoolId, userId }; }),
          materials: [0, 1, 2, 3, 4].map((i) => ({ label: v.text(`label-${i}`), url: v.text(`url-${i}`) })).filter((m) => m.label.trim() || m.url.trim()),
        })}>
          <fieldset>
            <legend className="text-sm font-medium text-ink">Who came</legend>
            {!rows.length && <Muted>Nobody has joined the schools it is for yet.</Muted>}
            {rows.map(({ school, user }) => {
              const seat = seats.find((s) => s.userId === user.id && s.schoolId === school.id);
              return <label key={`${school.id}|${user.id}`} className="flex min-h-11 items-center gap-3 border-b border-border text-sm text-ink last:border-0"><input type="checkbox" name="came" value={`${school.id}|${user.id}`} defaultChecked={!!seat && seat.attended !== false} className="h-5 w-5 shrink-0 accent-primary" /><span>{user.fullName}<span className="block text-xs text-ink-muted">{school.name}{seat ? ". Said they will come" : ""}</span></span></label>;
            })}
          </fieldset>
          <Field label="Link to the recording (optional)" hint="Tell people before you record. Never record students."><Input name="recordingUrl" type="url" placeholder="https://" defaultValue={o.recordingUrl} /></Field>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-ink">Materials (optional)</legend>
            {[0, 1, 2, 3, 4].map((i) => <div key={i} className="grid gap-2 sm:grid-cols-[10rem_minmax(0,1fr)]"><Input name={`label-${i}`} aria-label={`Material ${i + 1}: name`} placeholder="Name" defaultValue={o.materials[i]?.label} /><Input name={`url-${i}`} type="url" aria-label={`Material ${i + 1}: link`} placeholder="https://" defaultValue={o.materials[i]?.url} /></div>)}
          </fieldset>
        </ActionForm>
      )}
    </Modal>
  );
}

function OfficeSession({ o }: { o: OrientationRecord }) {
  const { state, session, run } = useWorkspace();
  const may = can(session.role, "orientation.manage");
  // Attendance opens on the day. Before the start time the save itself refuses.
  const hasStarted = indiaParts(o.startsAt).on <= state.today;
  const seats = state.orientationSeats.filter((s) => s.sessionId === o.id);
  const came = seats.filter((s) => s.attended);
  const rated = came.filter((s) => s.rating);
  const person = (id: string) => state.users.find((u) => u.id === id)?.fullName ?? "Former team member";
  const school = (id: string) => state.schools.find((s) => s.id === id)?.name ?? "School";
  const listed = o.status === "held" ? came : seats;
  return (
    <Section title={o.title} description={`${formatDisplayDateTime(o.startsAt)}, ${length(o.minutes)}. Led by ${o.host}.`} action={<StatusLabel status={o.status} />}>
      <Facts items={[
        ["Schools", o.schoolId ? school(o.schoolId) : "Every school"], ["For", o.audience.map((r) => ROLE_META[r].label).join(", ")], ["Meeting link", <EvidenceLink key="l" url={o.meetingUrl} />],
        [o.status === "held" ? "Attended" : "Will come", String(listed.length)], ...(o.status === "held" ? [["Average rating", rated.length ? `${(rated.reduce((n, s) => n + s.rating!, 0) / rated.length).toFixed(1)} of 5, from ${rated.length}` : "No feedback yet"] as [string, string]] : []),
      ]} />
      {o.cancelReason && <p className="mt-3 text-sm text-ink"><span className="text-ink-muted">Cancelled: </span>{o.cancelReason}</p>}
      <details className="group mt-3 text-sm text-ink">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 font-medium text-primary">Details, people and feedback<ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden /></summary>
        <div className="space-y-4">
          <SessionText o={o} />
          {listed.length ? <ul className="divide-y divide-border">{listed.map((s) => <li key={s.id} className="py-2"><p className="font-medium">{person(s.userId)}</p><p className="text-xs text-ink-muted">{school(s.schoolId)}{s.rating ? `. ${s.rating} of 5. ${s.feedback ?? ""}` : ""}</p></li>)}</ul> : <Muted>Nobody is on the list yet.</Muted>}
        </div>
      </details>
      {may && o.status !== "cancelled" && (
        <div className="mt-3 flex flex-wrap gap-2">
          {(hasStarted || o.status === "held") && <RecordSession o={o} />}
          {o.status === "scheduled" && <><PlanSession o={o} /><ReasonButton label="Cancel session" title="Cancel this session?" description="Everyone on the list is told." onSubmit={(reason) => run("cancelOrientation", { id: o.id, reason })} /></>}
        </div>
      )}
    </Section>
  );
}

export function AdminOrientation() {
  const { state, session } = useWorkspace();
  const coming = state.orientations.filter((o) => o.status === "scheduled").sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const past = state.orientations.filter((o) => o.status !== "scheduled").sort((a, b) => b.startsAt.localeCompare(a.startsAt));
  const list = (rows: OrientationRecord[], empty: string) => (rows.length ? <div className="grid items-start gap-5 lg:grid-cols-2">{rows.map((o) => <OfficeSession key={o.id} o={o} />)}</div> : <EmptyState title="Nothing here" description={empty} />);
  return (
    <div className="space-y-5">
      <PageHeader title="Orientation sessions" description="Live online sessions for the people at your schools." actions={can(session.role, "orientation.manage") && <PlanSession />} />
      <Tabs label="Sessions" items={[
        { value: "coming", label: "Planned", count: coming.length, content: list(coming, "Plan a session, and the people it is for are told.") },
        { value: "past", label: "Held and cancelled", count: past.length, content: list(past, "Sessions appear here after attendance is recorded.") },
      ]} />
    </div>
  );
}
