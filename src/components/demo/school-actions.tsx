"use client";

import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { StatusLabel } from "@/components/shared/status-label";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { Table, Td } from "@/components/ui/table";
import { Tabs } from "@/components/ui/tabs";
import { can } from "@/lib/auth/permissions";
import { PILLARS } from "@/lib/constants/pillars";
import { formatDisplayDate } from "@/lib/dates";
import { DEMO_TODAY } from "@/lib/demo/clock";
import { addDays } from "@/lib/demo/engine";
import { schoolStaff } from "@/lib/demo/selectors";
import type { DemoActionItem } from "@/lib/demo/types";
import { ActionForm, Due, Facts, Field, Muted, ReasonButton, Section, announce } from "@/components/shared/kit";
import { useDemoSession } from "./shell";

const SOURCES = { audit: "Readiness audit", check_in: "Weekly check-in", visit: "Monthly visit", scorecard: "Scorecard", manual: "Added directly" } as const;

export function ActionTable({ actions, showSchool }: { actions: DemoActionItem[]; showSchool?: boolean }) {
  const { state, session, user, run } = useDemoSession();
  const rows = [...actions].sort((a, b) => Number(a.status !== "open") - Number(b.status !== "open") || a.dueOn.localeCompare(b.dueOn));
  return (
    <Table caption="Improvement actions" empty="No improvement actions." head={["Action", ...(showSchool ? ["School"] : []), "Owner", "Due", "Status", { label: "Close", right: true, hidden: true }]}>
      {rows.map((a) => (
        <tr key={a.id}>
          <Td><p className="font-medium text-ink">{a.title}</p><p className="text-xs">{a.pillarNumber ? `${PILLARS[a.pillarNumber - 1]?.shortName}, ` : ""}{SOURCES[a.sourceType].toLowerCase()}</p></Td>
          {showSchool && <Td><Link href={`/mentor/schools/${a.schoolId}`} className="text-primary hover:underline">{state.schools.find((s) => s.id === a.schoolId)?.name}</Link></Td>}
          <Td>{state.users.find((u) => u.id === a.ownerId)?.fullName}</Td>
          <Td>{a.status === "open" ? <Due on={a.dueOn} overdue={a.dueOn < DEMO_TODAY} /> : <span className="text-xs">Closed {formatDisplayDate(a.completedAt)}</span>}</Td>
          <Td><StatusLabel status={a.status} /></Td>
          <Td right>{a.status === "open" && (a.ownerId === user.id || can(session.role, "action.create")) && <Button size="sm" variant="secondary" onClick={() => announce(run("completeAction", { id: a.id }))}>Mark done</Button>}</Td>
        </tr>
      ))}
    </Table>
  );
}

export function OwnerSelect({ schoolId, ...props }: { schoolId: string } & React.ComponentProps<typeof Select>) {
  const { state } = useDemoSession();
  return <Select {...props}>{schoolStaff(state, schoolId).map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}</Select>;
}

export function AddAction({ schoolId, pillarNumber, title = "", source, label = "Add action" }: { schoolId: string; pillarNumber?: number; title?: string; source?: keyof typeof SOURCES; label?: string }) {
  const { session, run } = useDemoSession();
  if (!can(session.role, "action.create")) return null;
  return (
    <Modal title="Add an improvement action" trigger={<Button size="sm" variant="secondary">{label}</Button>}>
      {(close) => (
        <ActionForm submitLabel="Add action" onDone={close} onSubmit={(v) => run("createAction", { schoolId, title: v.text("title"), ownerId: v.text("ownerId"), dueOn: v.text("dueOn"), sourceType: source ?? (session.role === "mentor" ? "check_in" : "manual"), ...(v.text("pillar") ? { pillarNumber: v.number("pillar") } : {}) })}>
          <Field label="Action"><Textarea name="title" defaultValue={title} /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Owner"><OwnerSelect schoolId={schoolId} name="ownerId" /></Field>
            <Field label="Due date"><Input type="date" name="dueOn" min={DEMO_TODAY} defaultValue={addDays(DEMO_TODAY, 14)} /></Field>
            <Field label="Pillar" className="sm:col-span-2"><Select name="pillar" defaultValue={pillarNumber ?? ""}><option value="">Whole school</option>{PILLARS.map((p) => <option key={p.number} value={p.number}>{p.name}</option>)}</Select></Field>
          </div>
        </ActionForm>
      )}
    </Modal>
  );
}

export function RecoveryList({ schoolId }: { schoolId: string }) {
  const { state, session, run } = useDemoSession();
  const plans = state.recoveryPlans.filter((r) => r.schoolId === schoolId);
  const manage = can(session.role, "recovery.manage");
  return (
    <Section
      title="Recovery plans"
      description="Opened when a pillar falls behind plan. Each must finish within 30 days."
      action={manage && (
        <Modal title="Open a recovery plan" trigger={<Button size="sm" variant="secondary">Open recovery plan</Button>}>
          {(close) => (
            <ActionForm submitLabel="Open plan" onDone={close} onSubmit={(v) => run("createRecovery", { schoolId, pillarNumber: v.number("pillar"), cause: v.text("cause"), ownerId: v.text("ownerId"), dueOn: v.text("dueOn"), expectedResult: v.text("expected") })}>
              <Field label="Pillar"><Select name="pillar">{PILLARS.map((p) => <option key={p.number} value={p.number}>{p.name}</option>)}</Select></Field>
              <Field label="Cause"><Textarea name="cause" /></Field>
              <Field label="Expected result"><Textarea name="expected" /></Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Owner"><OwnerSelect schoolId={schoolId} name="ownerId" /></Field>
                <Field label="Finish by"><Input type="date" name="dueOn" min={addDays(DEMO_TODAY, 1)} max={addDays(DEMO_TODAY, 30)} defaultValue={addDays(DEMO_TODAY, 21)} /></Field>
              </div>
            </ActionForm>
          )}
        </Modal>
      )}
    >
      {plans.length ? (
        <ul className="divide-y divide-border">
          {plans.map((r) => (
            <li key={r.id} className="space-y-3 py-4 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium text-ink">{PILLARS[r.pillarNumber - 1]?.name}</p>
                <div className="flex items-center gap-2">
                  <StatusLabel status={r.status} />
                  {r.status === "open" && manage && (["achieved", "missed"] as const).map((s) => (
                    <ReasonButton key={s} label={s === "achieved" ? "Close as achieved" : "Close as missed"} title="Close this recovery plan" fieldLabel="Actual result" variant={s === "achieved" ? "secondary" : "ghost"} onSubmit={(actualResult) => run("closeRecovery", { id: r.id, status: s, actualResult })} />
                  ))}
                </div>
              </div>
              <Facts items={[["Cause", r.cause], ["Expected result", r.expectedResult], ["Owner and dates", `${state.users.find((u) => u.id === r.ownerId)?.fullName}, ${formatDisplayDate(r.startsOn)} to ${formatDisplayDate(r.dueOn)}`], ...(r.actualResult ? ([["Actual result", r.actualResult]] as Array<[string, string]>) : [])]} />
            </li>
          ))}
        </ul>
      ) : <Muted>No recovery plans have been opened.</Muted>}
    </Section>
  );
}

export function CheckInList({ schoolId }: { schoolId: string }) {
  const { state } = useDemoSession();
  const rows = state.checkIns.filter((c) => c.schoolId === schoolId).sort((a, b) => b.heldOn.localeCompare(a.heldOn));
  if (!rows.length) return <Muted>No check-ins have been recorded.</Muted>;
  return (
    <div className="space-y-4">
      {rows.map((c) => (
        <Section key={c.id} title={formatDisplayDate(c.heldOn)} description={state.users.find((u) => u.id === c.mentorId)?.fullName}>
          <Facts items={[["Done", c.done], ["Due", c.due], ["Blocked", c.blocked], ["Next step", c.nextStep]]} />
        </Section>
      ))}
    </div>
  );
}

export function VisitList({ schoolId }: { schoolId: string }) {
  const { state, session, run } = useDemoSession();
  const rows = state.visits.filter((v) => v.schoolId === schoolId).sort((a, b) => b.month.localeCompare(a.month));
  if (!rows.length) return <Muted>No monthly visits have been planned.</Muted>;
  return (
    <div className="space-y-4">
      {rows.map((v) => (
        <Section
          key={v.id}
          title={v.heldOn ? `Visit held on ${formatDisplayDate(v.heldOn)}` : `Visit planned for ${formatDisplayDate(v.plannedOn)}`}
          description={v.principalAgreedByName ? `Agreed by ${v.principalAgreedByName}` : v.status === "held" ? "Waiting for the Principal's agreement" : undefined}
          action={<div className="flex items-center gap-2"><StatusLabel status={v.status} />{v.status === "held" && can(session.role, "visit.agree") && <Button size="sm" onClick={() => announce(run("agreeVisit", { id: v.id }))}>Agree notes</Button>}</div>}
          flush={v.pillarNotes.length > 0}
        >
          {v.pillarNotes.length ? (
            <>
              <p className="px-5 py-4 text-sm text-ink">{v.observation}</p>
              <Table caption="Pillar notes" head={["Pillar", { label: "Done of planned", right: true }, "Main result", "Help needed"]}>
                {v.pillarNotes.map((n) => <tr key={n.pillarNumber}><Td className="font-medium text-ink">{PILLARS[n.pillarNumber - 1]?.shortName}</Td><Td right>{n.doneCount} of {n.plannedCount}</Td><Td>{n.mainResult}</Td><Td>{n.helpNeeded || "None"}</Td></tr>)}
              </Table>
            </>
          ) : <Muted>Notes will appear after the visit.</Muted>}
        </Section>
      ))}
    </div>
  );
}

export function SchoolActions({ schoolId }: { schoolId: string }) {
  const { state, session } = useDemoSession();
  const actions = state.actions.filter((a) => a.schoolId === schoolId);
  const open = actions.filter((a) => a.status === "open").length;
  return (
    <div className="space-y-6">
      <PageHeader title="Actions and mentoring" description="Improvement actions, recovery plans and mentor records in one place." actions={<AddAction schoolId={schoolId} />} />
      <Tabs
        label="Actions and mentoring"
        items={[
          { value: "actions", label: "Actions", count: open, content: <Section title="Improvement actions" flush><ActionTable actions={actions} /></Section> },
          ...(session.role === "teacher" ? [] : [{ value: "recovery", label: "Recovery plans", count: state.recoveryPlans.filter((r) => r.schoolId === schoolId && r.status === "open").length, content: <RecoveryList schoolId={schoolId} /> }]),
          ...(can(session.role, "checkin.view")
            ? [
                { value: "check-ins", label: "Weekly check-ins", content: <CheckInList schoolId={schoolId} /> },
                { value: "visits", label: "Monthly visits", content: <VisitList schoolId={schoolId} /> },
              ]
            : []),
        ]}
      />
    </div>
  );
}
