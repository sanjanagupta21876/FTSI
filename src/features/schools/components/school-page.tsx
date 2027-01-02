"use client";

import Link from "next/link";
import { CheckCircle2, Circle } from "lucide-react";
import { ActionButton, ActionForm, BarList, Facts, Field, Muted, ReasonButton, Section, score } from "@/components/shared/kit";
import { PageHeader } from "@/components/shared/page-header";
import { StatusLabel } from "@/components/shared/status-label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { Table, Td } from "@/components/ui/table";
import { Tabs } from "@/components/ui/tabs";
import { ProposeMentor } from "@/features/mentors/components/propose-mentor";
import type { Person } from "@/features/mentors/types";
import { ClassSections } from "@/features/team/components/class-sections";
import { ProfileFacilities, ProfileSchool, ProfileSurvey, ProfileWishes, SURVEY_NOTE } from "@/features/registrations/components/profile-facts";
import { PILLARS } from "@/lib/constants/pillars";
import { ROLE_META } from "@/lib/constants/roles";
import { formatDisplayDate, formatDisplayDateTime } from "@/lib/dates";
import { sessionLabel, sessionStartYear } from "@/lib/programme-year";
import { MANUAL_ONBOARDING, type SchoolActions, type SchoolDetail, type SchoolPermissions } from "../types";
import { SchoolFields, readSchoolFields } from "./school-fields";

export function SchoolPage({ school, may, mentors, today, actions }: { school: SchoolDetail; may: SchoolPermissions; mentors: Person[]; today: string; actions: SchoolActions }) {
  const year = sessionStartYear(today);
  const schoolId = school.id;
  const inSetup = school.status === "onboarding";
  const mandatory = school.setup.filter((i) => i.isMandatory);
  const open = mandatory.filter((i) => !i.isDone).length;
  const canChangeStatus = may.edit && (school.status === "active" || school.status === "paused");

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
                onSubmit={(reason) => actions.setStatus({ schoolId, status: school.status === "active" ? "paused" : "active", reason })}
              />
            )}
            {!inSetup && <Button asChild size="sm"><Link href={`/school/${school.id}`}>Open school dashboard</Link></Button>}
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
                description={inSetup ? "Items verified by the system complete when the underlying record exists." : "Setup finished. These items are kept for reference."}
                action={inSetup && may.activate && <ActionButton size="sm" onAction={() => actions.activateSchool({ schoolId })}>Activate school</ActionButton>}
              >
                <ul className="divide-y divide-border">
                  {school.setup.map((i) => {
                    const done = i.isDone;
                    return (
                      <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                        <div className="flex min-w-0 items-start gap-2.5">
                          {done ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-label="Complete" /> : <Circle className="mt-0.5 h-4 w-4 shrink-0 text-ink-subtle" aria-label="Open" />}
                          <div>
                            <p className="text-sm text-ink">{i.label}</p>
                            <p className="text-xs text-ink-muted">{done ? `${i.doneBy}, ${formatDisplayDate(i.doneOn)}` : i.isMandatory ? "Mandatory" : "Optional"}</p>
                          </div>
                        </div>
                        {inSetup && may.onboard && (
                          MANUAL_ONBOARDING.has(i.key)
                            ? <ActionButton size="sm" variant="secondary" onAction={() => actions.setSetupItem({ schoolId, itemId: i.id, done: !done })}>{done ? "Reopen" : "Mark complete"}</ActionButton>
                            : i.key === "agreement_signed" && !done
                              ? <Button asChild size="sm" variant="secondary"><Link href={`/admin/mous/${schoolId}`}>Open the MOU</Link></Button>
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
                  action={may.edit && (
                    <Modal title="Edit school details" trigger={<Button size="sm" variant="secondary">Edit details</Button>}>
                      {(close) => (
                        <ActionForm submitLabel="Save details" onDone={close} onSubmit={(v) => actions.updateSchool({ ...readSchoolFields(v), schoolId })}>
                          <SchoolFields school={school} />
                        </ActionForm>
                      )}
                    </Modal>
                  )}
                >
                  <Facts items={[["Board", school.board], ["Location", `${school.city}, ${school.state}`], ["School code", school.code], ["Registered on", formatDisplayDate(school.registeredOn)], ["Teachers", school.teacherCount], ["Students (count only)", school.studentCount]]} />
                </Section>
                <Section
                  title="Academic session"
                  action={may.onboard && inSetup && (
                    <Modal title="Set academic session" trigger={<Button size="sm" variant="secondary">Change session</Button>}>
                      {(close) => (
                        <ActionForm submitLabel="Save session" onDone={close} onSubmit={(v) => actions.setSession({ schoolId, startYear: v.number("startYear") })}>
                          <Field label="Session (April to March)"><Select name="startYear" defaultValue={school.session?.startsOn.slice(0, 4)}>{[year, year + 1].map((y) => <option key={y} value={y}>{sessionLabel(y)}</option>)}</Select></Field>
                        </ActionForm>
                      )}
                    </Modal>
                  )}
                >
                  <Facts items={[["Session", school.session?.label ?? "Not set"], ["Starts", formatDisplayDate(school.session?.startsOn)], ["Ends", formatDisplayDate(school.session?.endsOn)]]} />
                </Section>
                <ClassSections schoolId={schoolId} classes={school.classes} canEdit={may.onboard && inSetup} actions={actions} />
              </div>
            ),
          },
          ...(school.profile ? [{
            value: "registration",
            label: "Registration",
            content: (
              <div className="grid items-start gap-6 lg:grid-cols-2">
                <Section title="What the school wants"><ProfileWishes profile={school.profile} /></Section>
                <Section title="Short survey" description={SURVEY_NOTE}><ProfileSurvey profile={school.profile} /></Section>
                <Section title="School"><ProfileSchool profile={school.profile} /></Section>
                <Section title="Facilities"><ProfileFacilities profile={school.profile} /></Section>
              </div>
            ),
          }] : []),
          {
            value: "team",
            label: "Mentor and team",
            content: (
              <div className="space-y-6">
                <Section title="FTSI Mentor" action={may.propose && !school.proposedMentorName && <ProposeMentor school={{ id: school.id, name: school.name, sessionEndsOn: school.session?.endsOn ?? null }} current={school.mentor} mentors={mentors} today={today} proposeMentor={actions.proposeMentor} />}>
                  <Facts items={[["Current mentor", school.mentor?.name ?? "Not assigned"], ["Proposal", school.proposedMentorName ? `${school.proposedMentorName}, awaiting the Programme Director` : "None"]]} />
                </Section>
                <Section title="School team" action={may.invite && <Button asChild size="sm" variant="secondary"><Link href="/admin/users">Invite a person</Link></Button>} flush>
                  <Table caption="School team" empty="Nobody has joined this school yet." head={["Name", "Role", "Since", "Status"]}>
                    {school.team.map((m) => <tr key={m.id}><Td className="font-medium text-ink">{m.name}</Td><Td>{ROLE_META[m.role].label}</Td><Td>{formatDisplayDate(m.since)}</Td><Td><StatusLabel status={m.status} /></Td></tr>)}
                  </Table>
                </Section>
              </div>
            ),
          },
          {
            value: "progress",
            label: "Progress",
            content: !school.progress ? <Muted>Progress appears once the year plan is approved.</Muted> : (
              <Section title={`Overall ${score(school.progress.overall)}`} description="Session to date, from accepted records only.">
                <BarList items={school.progress.pillars.map((p) => ({ label: PILLARS[p.number - 1]!.name, value: p.score, href: `/school/${school.id}/pillars/${p.number}` }))} />
              </Section>
            ),
          },
          ...(school.history ? [{
            value: "history",
            label: "History",
            content: (
              <Section title="Recorded changes" flush>
                <Table caption="Recorded changes" head={["When", "Person", "Change"]}>
                  {school.history.map((l) => <tr key={l.id}><Td className="whitespace-nowrap">{formatDisplayDateTime(l.at)}</Td><Td className="whitespace-nowrap">{l.person}</Td><Td className="text-ink">{l.summary}</Td></tr>)}
                </Table>
              </Section>
            ),
          }] : []),
        ]}
      />
      {inSetup && !school.team.some((m) => m.role === "coordinator" && m.status === "active") && (
        <p className="text-sm text-ink-muted"><Badge variant="attention">Next step</Badge> Invite an FTSI Coordinator from People and invitations.</p>
      )}
    </div>
  );
}
