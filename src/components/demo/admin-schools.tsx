"use client";

import * as React from "react";
import Link from "next/link";
import { CheckCircle2, Circle } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { NoPermissionState } from "@/components/shared/states";
import { StatusLabel } from "@/components/shared/status-label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { Table, Td } from "@/components/ui/table";
import { Tabs } from "@/components/ui/tabs";
import { can } from "@/lib/auth/permissions";
import { PILLARS } from "@/lib/constants/pillars";
import { ROLE_META } from "@/lib/constants/roles";
import { formatDisplayDate, formatDisplayDateTime } from "@/lib/dates";
import { DEMO_TODAY } from "@/lib/demo/clock";
import { MANUAL_ONBOARDING } from "@/lib/demo/engine";
import { activeMentorId, currentProgress, currentStageName, schoolMember } from "@/lib/demo/selectors";
import type { DemoSchool } from "@/lib/demo/types";
import { ActionForm, BarList, ConfirmButton, Facts, Field, Muted, ReasonButton, Section, announce, score } from "@/components/shared/kit";
import { ClassSections } from "./school-team";
import { useDemoSession } from "./shell";

const BOARDS = ["CBSE", "ICSE", "State Board", "IB", "Cambridge"];

function SchoolFields({ school }: { school?: DemoSchool }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="School name" className="sm:col-span-2"><Input name="name" defaultValue={school?.name} /></Field>
      <Field label="Board"><Select name="board" defaultValue={school?.board ?? "CBSE"}>{BOARDS.map((b) => <option key={b}>{b}</option>)}</Select></Field>
      {!school && <Field label="School code" hint="Must be unique, for example DEMO-ABC-06."><Input name="udiseCode" /></Field>}
      <Field label="City"><Input name="city" defaultValue={school?.city} /></Field>
      <Field label="State"><Input name="state" defaultValue={school?.state} /></Field>
      <Field label="Number of teachers"><Input name="teacherCount" type="number" min={0} defaultValue={school?.teacherCount} /></Field>
    </div>
  );
}

export function AdminSchools() {
  const { state, session, run } = useDemoSession();
  const [query, setQuery] = React.useState("");
  const [status, setStatus] = React.useState("all");
  const rows = state.schools.filter(
    (s) => (status === "all" || s.status === status) && `${s.name} ${s.city} ${s.state} ${s.board}`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <div className="space-y-6">
      <PageHeader
        title="Schools"
        description="Registration, setup and delivery status of every school."
        actions={can(session.role, "school.create") && (
          <Modal title="Register a school" description="The school starts in onboarding with a setup checklist." trigger={<Button size="sm">Register school</Button>}>
            {(close) => (
              <ActionForm submitLabel="Register school" onDone={close} onSubmit={(v) => run("createSchool", { name: v.text("name"), board: v.text("board"), city: v.text("city"), state: v.text("state"), udiseCode: v.text("udiseCode"), teacherCount: v.number("teacherCount") })}>
                <SchoolFields />
              </ActionForm>
            )}
          </Modal>
        )}
      />
      <div className="flex flex-col gap-3 sm:flex-row">
        <Input aria-label="Search schools" placeholder="Search by name, city or board" value={query} onChange={(e) => setQuery(e.target.value)} className="sm:max-w-sm" />
        <Select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)} className="sm:max-w-44">
          <option value="all">All statuses</option><option value="active">Active</option><option value="onboarding">Onboarding</option><option value="paused">Paused</option>
        </Select>
      </div>
      <Section title={`${rows.length} ${rows.length === 1 ? "school" : "schools"}`} flush>
        <Table caption="Schools" empty="No school matches this search." head={["School", "Board", "Status", "Current stage", "Mentor", { label: "Progress", right: true }]}>
          {rows.map((s) => (
            <tr key={s.id}>
              <Td><Link href={`/admin/schools/${s.id}`} className="font-medium text-ink hover:text-primary hover:underline">{s.name}</Link><p className="text-xs">{s.city}, {s.state}</p></Td>
              <Td>{s.board}</Td><Td><StatusLabel status={s.status} /></Td><Td>{currentStageName(state, s.id)}</Td>
              <Td>{state.users.find((u) => u.id === activeMentorId(state, s.id))?.fullName ?? "Not assigned"}</Td>
              <Td right className="font-medium text-ink">{score(currentProgress(state, s.id).overall)}</Td>
            </tr>
          ))}
        </Table>
      </Section>
    </div>
  );
}

function ProposeMentor({ school }: { school: DemoSchool }) {
  const { state, run } = useDemoSession();
  const current = activeMentorId(state, school.id);
  return (
    <Modal title={`Propose a mentor for ${school.name}`} description="The Programme Director decides every proposal." trigger={<Button size="sm" variant="secondary">{current ? "Propose change" : "Propose mentor"}</Button>}>
      {(close) => (
        <ActionForm submitLabel="Send proposal" onDone={close} onSubmit={(v) => run("proposeMentor", { schoolId: school.id, mentorId: v.text("mentorId"), startsOn: v.text("startsOn"), note: v.text("note") })}>
          <Field label="Mentor"><Select name="mentorId">{state.users.filter((u) => u.internalRoles.includes("mentor") && u.id !== current).map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}</Select></Field>
          <Field label="Start date"><Input name="startsOn" type="date" min={DEMO_TODAY} max={school.sessionEndsOn} defaultValue={DEMO_TODAY} /></Field>
          <Field label="Handover note (optional)"><Textarea name="note" /></Field>
        </ActionForm>
      )}
    </Modal>
  );
}

export function AdminSchoolDetail({ schoolId }: { schoolId: string }) {
  const { state, session, run } = useDemoSession();
  const school = state.schools.find((s) => s.id === schoolId);
  if (!school) return <NoPermissionState message="We could not find that school." backHref="/admin/schools" backLabel="Back to schools" />;

  const onboard = can(session.role, "school.onboard");
  const mandatory = school.onboardingItems.filter((i) => i.isMandatory);
  const open = mandatory.filter((i) => i.status !== "completed").length;
  const mentorId = activeMentorId(state, school.id);
  const proposal = state.mentorAssignments.find((a) => a.schoolId === school.id && a.status === "proposed");
  const progress = currentProgress(state, school.id);
  const people = state.users.flatMap((u) => u.memberships.filter((m) => m.schoolId === school.id).map((m) => ({ u, m })));
  const canChangeStatus = can(session.role, "school.edit") && (school.status === "active" || school.status === "paused");

  return (
    <div className="space-y-6">
      <PageHeader
        title={school.name}
        description={`${school.board}, ${school.city}, ${school.state}`}
        breadcrumbs={[{ label: "Schools", href: "/admin/schools" }, { label: school.name }]}
        actions={
          <>
            <StatusLabel status={school.status} />
            {canChangeStatus && (
              <ReasonButton
                label={school.status === "active" ? "Pause school" : "Reactivate school"}
                title={school.status === "active" ? "Pause this school?" : "Reactivate this school?"}
                description={school.status === "active" ? "All records become read-only until the school is reactivated." : "The school team can make changes again."}
                onSubmit={(reason) => run("setSchoolStatus", { schoolId, status: school.status === "active" ? "paused" : "active", reason })}
              />
            )}
            {school.status !== "onboarding" && <Button asChild size="sm"><Link href={`/school/${school.id}`}>Open school dashboard</Link></Button>}
          </>
        }
      />

      <Tabs
        label="School records"
        items={[
          {
            value: "setup",
            label: "Setup",
            content: (
              <Section
                title={`${mandatory.length - open} of ${mandatory.length} mandatory items complete`}
                description={school.status === "onboarding" ? "Items verified by the system complete when the underlying record exists." : "Setup finished. These items are kept for reference."}
                action={school.status === "onboarding" && can(session.role, "school.activate") && <Button size="sm" onClick={() => announce(run("activateSchool", { schoolId }))}>Activate school</Button>}
              >
                <ul className="divide-y divide-border">
                  {school.onboardingItems.map((i) => {
                    const done = i.status === "completed";
                    return (
                      <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                        <div className="flex min-w-0 items-start gap-2.5">
                          {done ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-label="Complete" /> : <Circle className="mt-0.5 h-4 w-4 shrink-0 text-ink-subtle" aria-label="Open" />}
                          <div>
                            <p className="text-sm text-ink">{i.label}</p>
                            <p className="text-xs text-ink-muted">{done ? `${i.completedBy}, ${formatDisplayDate(i.completedAt)}` : i.isMandatory ? "Mandatory" : "Optional"}</p>
                          </div>
                        </div>
                        {school.status === "onboarding" && onboard && (
                          MANUAL_ONBOARDING.has(i.key)
                            ? <Button size="sm" variant="secondary" onClick={() => announce(run("toggleOnboardingItem", { schoolId, itemId: i.id }))}>{done ? "Reopen" : "Mark complete"}</Button>
                            : <span className="text-xs text-ink-muted">Checked by the system</span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </Section>
            ),
          },
          {
            value: "profile",
            label: "Profile and session",
            content: (
              <div className="space-y-6">
                <Section
                  title="School profile"
                  action={can(session.role, "school.edit") && (
                    <Modal title="Edit school details" trigger={<Button size="sm" variant="secondary">Edit details</Button>}>
                      {(close) => (
                        <ActionForm submitLabel="Save details" onDone={close} onSubmit={(v) => run("updateSchool", { schoolId, name: v.text("name"), board: v.text("board"), city: v.text("city"), state: v.text("state"), teacherCount: v.number("teacherCount") })}>
                          <SchoolFields school={school} />
                        </ActionForm>
                      )}
                    </Modal>
                  )}
                >
                  <Facts items={[["Board", school.board], ["Location", `${school.city}, ${school.state}`], ["School code", school.udiseCode], ["Registered on", formatDisplayDate(school.registeredOn)], ["Teachers", school.teacherCount], ["Students (count only)", school.studentCount]]} />
                </Section>
                <Section
                  title="Academic session"
                  action={onboard && school.status === "onboarding" && (
                    <Modal title="Set academic session" trigger={<Button size="sm" variant="secondary">Change session</Button>}>
                      {(close) => (
                        <ActionForm submitLabel="Save session" onDone={close} onSubmit={(v) => run("setAcademicSession", { schoolId, startYear: v.number("startYear") })}>
                          <Field label="Session (April to March)"><Select name="startYear" defaultValue={school.sessionStartsOn.slice(0, 4)}><option value="2026">2026–27</option><option value="2027">2027–28</option></Select></Field>
                        </ActionForm>
                      )}
                    </Modal>
                  )}
                >
                  <Facts items={[["Session", school.sessionLabel], ["Starts", formatDisplayDate(school.sessionStartsOn)], ["Ends", formatDisplayDate(school.sessionEndsOn)]]} />
                </Section>
                <ClassSections school={school} canEdit={onboard && school.status === "onboarding"} />
              </div>
            ),
          },
          {
            value: "team",
            label: "Mentor and team",
            content: (
              <div className="space-y-6">
                <Section title="FTSI Mentor" action={can(session.role, "mentor.propose") && !proposal && <ProposeMentor school={school} />}>
                  <Facts items={[["Current mentor", state.users.find((u) => u.id === mentorId)?.fullName ?? "Not assigned"], ["Proposal", proposal ? `${state.users.find((u) => u.id === proposal.mentorId)?.fullName}, awaiting the Programme Director` : "None"]]} />
                </Section>
                <Section title="School team" action={can(session.role, "invitation.manage") && <Button asChild size="sm" variant="secondary"><Link href="/admin/users">Invite a person</Link></Button>} flush>
                  <Table caption="School team" empty="Nobody has joined this school yet." head={["Name", "Role", "Since", "Status"]}>
                    {people.map(({ u, m }) => <tr key={m.id}><Td className="font-medium text-ink">{u.fullName}</Td><Td>{ROLE_META[m.role].label}</Td><Td>{formatDisplayDate(m.startsOn)}</Td><Td><StatusLabel status={m.status} /></Td></tr>)}
                  </Table>
                </Section>
              </div>
            ),
          },
          {
            value: "progress",
            label: "Progress",
            content: progress.overall === null ? <Muted>Progress appears once the year plan is approved.</Muted> : (
              <Section title={`Overall ${score(progress.overall)}`} description="Session to date, from accepted records only.">
                <BarList items={progress.pillars.map((p) => ({ label: PILLARS[p.pillarNumber - 1]!.name, value: p.score, href: `/school/${school.id}/pillars/${p.pillarNumber}` }))} />
              </Section>
            ),
          },
          {
            value: "history",
            label: "History",
            content: (
              <Section title="Recorded changes" flush>
                <Table caption="Recorded changes" head={["When", "Person", "Change"]}>
                  {state.auditLog.filter((l) => l.schoolId === school.id).map((l) => <tr key={l.id}><Td className="whitespace-nowrap">{formatDisplayDateTime(l.at)}</Td><Td className="whitespace-nowrap">{l.actorName}</Td><Td className="text-ink">{l.summary}</Td></tr>)}
                </Table>
              </Section>
            ),
          },
        ]}
      />
      {!schoolMember(state, school.id, "coordinator") && school.status === "onboarding" && (
        <p className="text-sm text-ink-muted"><Badge variant="attention">Next step</Badge> Invite an FTSI Coordinator from People and invitations.</p>
      )}
    </div>
  );
}

export function AdminMentors() {
  const { state, session, run } = useDemoSession();
  const proposals = state.mentorAssignments.filter((a) => a.status === "proposed");
  const school = (id: string) => state.schools.find((s) => s.id === id);
  const mentor = (id: string) => state.users.find((u) => u.id === id)?.fullName;
  const decide = can(session.role, "mentor.decide");
  return (
    <div className="space-y-6">
      <PageHeader title="Mentor assignments" description="Operations proposes a mentor. The Programme Director decides. A mentor sees only assigned schools." />
      <Section title="Waiting for a decision">
        {proposals.length ? (
          <ul className="divide-y divide-border">
            {proposals.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div><p className="text-sm font-medium text-ink">{mentor(p.mentorId)} for {school(p.schoolId)?.name}</p><p className="text-xs text-ink-muted">From {formatDisplayDate(p.startsOn)}. {p.handoverNote}</p></div>
                {decide ? (
                  <div className="flex gap-2">
                    <ConfirmButton label="Decline" title={`Decline ${mentor(p.mentorId)} for ${school(p.schoolId)?.name}?`} onConfirm={() => run("decideMentor", { id: p.id, approve: false })} />
                    <Button size="sm" onClick={() => announce(run("decideMentor", { id: p.id, approve: true }))}>Approve</Button>
                  </div>
                ) : <Badge variant="attention">Awaiting Director</Badge>}
              </li>
            ))}
          </ul>
        ) : <Muted>No proposals are waiting.</Muted>}
      </Section>
      <Section title="Schools and mentors" flush>
        <Table caption="Schools and mentors" head={["School", "Current mentor", "Since", ...(can(session.role, "mentor.propose") ? [{ label: "Action", right: true }] : [])]}>
          {state.schools.map((s) => {
            const current = state.mentorAssignments.find((a) => a.schoolId === s.id && a.status === "active");
            return (
              <tr key={s.id}>
                <Td><Link href={`/admin/schools/${s.id}`} className="font-medium text-ink hover:text-primary hover:underline">{s.name}</Link></Td>
                <Td>{current ? mentor(current.mentorId) : "Not assigned"}</Td><Td>{formatDisplayDate(current?.startsOn)}</Td>
                {can(session.role, "mentor.propose") && <Td right>{proposals.some((p) => p.schoolId === s.id) ? "Proposal sent" : <ProposeMentor school={s} />}</Td>}
              </tr>
            );
          })}
        </Table>
      </Section>
      <Section title="Mentor workload" flush>
        <Table caption="Mentor workload" head={["Mentor", "Assigned schools", { label: "Count", right: true }]}>
          {state.users.filter((u) => u.internalRoles.includes("mentor")).map((u) => {
            const own = state.schools.filter((s) => activeMentorId(state, s.id) === u.id);
            return <tr key={u.id}><Td className="font-medium text-ink">{u.fullName}</Td><Td>{own.map((s) => s.name).join(", ") || "None"}</Td><Td right>{own.length}</Td></tr>;
          })}
        </Table>
      </Section>
    </div>
  );
}
