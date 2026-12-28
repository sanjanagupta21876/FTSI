"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  FileCheck2,
  RotateCcw,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/shared/page-header";
import { StatusLabel } from "@/components/shared/status-label";
import { PrivacyHint } from "@/components/shared/banners";
import { InlineFeedback } from "./inline-feedback";
import { useDemo } from "@/lib/demo/store";
import { formatDisplayDate } from "@/lib/dates";
import { PILLARS } from "@/lib/constants/pillars";

export function MentorHomeDemo() {
  const { state } = useDemo();
  const activeAssignments = state.mentorAssignments.filter((a) => a.status === "active");

  const schoolRows = activeAssignments
    .map((a) => {
      const school = state.schools.find((s) => s.id === a.schoolId);
      if (!school) return null;
      const dueReports = state.activities.filter((x) => x.schoolId === school.id && x.status === "report_due").length;
      const reviewReports = state.activities.filter((x) => x.schoolId === school.id && x.status === "report_submitted").length;
      const reviewEvidence = state.evidenceItems.filter((e) => e.schoolId === school.id && e.status === "added").length;
      const openRecovery = state.recoveryPlans.filter((r) => r.schoolId === school.id && r.status === "open").length;
      const lastCheckIn = state.checkIns.find((c) => c.schoolId === school.id);
      const needScore = dueReports * 3 + openRecovery * 2 + reviewReports + reviewEvidence;
      return { school, dueReports, reviewReports, reviewEvidence, openRecovery, lastCheckIn, needScore };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => b.needScore - a.needScore);

  const callFirst = schoolRows[0];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mentor workspace"
        description="Assigned schools sorted by support need: late reports, open recovery plans and pending reviews."
        actions={
          <Button asChild size="sm" variant="secondary">
            <Link href="/mentor/reviews">
              <FileCheck2 className="h-4 w-4" />
              Open review queue
            </Link>
          </Button>
        }
      />

      {callFirst && (
        <Card className="border-attention/35 bg-attention-soft/50">
          <CardContent className="p-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 text-attention shrink-0" />
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-attention">Call first</p>
                <h2 className="text-base font-semibold text-ink">{callFirst.school.name}</h2>
                <p className="text-sm text-ink-muted">
                  {callFirst.dueReports} report(s) due · {callFirst.openRecovery} open recovery plan(s) · {callFirst.reviewReports + callFirst.reviewEvidence} item(s) awaiting review.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <Button asChild size="sm">
                <Link href={`/mentor/schools/${callFirst.school.id}/check-ins/new`}>
                  <ClipboardCheck className="h-4 w-4" />
                  Log check-in
                </Link>
              </Button>
              <Button asChild size="sm" variant="secondary">
                <Link href={`/mentor/schools/${callFirst.school.id}`}>Summary</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="space-y-3">
        {schoolRows.map((row) => (
          <Card key={row.school.id}>
            <CardContent className="p-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-semibold text-ink">{row.school.name}</h3>
                  <StatusLabel status={row.school.status} />
                </div>
                <p className="text-xs text-ink-muted">
                  {row.school.city}, {row.school.state} · Last check-in:{" "}
                  {row.lastCheckIn ? formatDisplayDate(row.lastCheckIn.heldOn) : "None yet"}
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Badge variant={row.dueReports > 0 ? "danger" : "neutral"}>
                    {row.dueReports} report due
                  </Badge>
                  <Badge variant={row.reviewReports + row.reviewEvidence > 0 ? "primary" : "neutral"}>
                    {row.reviewReports + row.reviewEvidence} to review
                  </Badge>
                  <Badge variant={row.openRecovery > 0 ? "attention" : "neutral"}>
                    {row.openRecovery} recovery plan
                  </Badge>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <Button asChild variant="secondary" size="sm">
                  <Link href={`/mentor/schools/${row.school.id}`}>Open summary</Link>
                </Button>
                <Button asChild size="sm">
                  <Link href={`/mentor/schools/${row.school.id}/check-ins/new`}>
                    <ClipboardCheck className="h-4 w-4" />
                    Log check-in
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function MentorReviewsDemo() {
  const { state, reviewActivityReport, reviewEvidenceItem, getSchoolName, getUserName } = useDemo();
  const [tab, setTab] = React.useState<"reports" | "evidence">("reports");
  const [notes, setNotes] = React.useState<Record<string, string>>({});
  const [feedback, setFeedback] = React.useState<{ ok: boolean; message: string } | null>(null);

  const pendingReports = state.activities.filter((a) => a.status === "report_submitted" && a.report);
  const pendingEvidence = state.evidenceItems.filter((e) => e.status === "added");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Review queue"
        description="Accept or return submitted activity reports and evidence links with one clear reason. Only accepted records feed scorecards."
        breadcrumbs={[{ label: "Mentor workspace", href: "/mentor" }, { label: "Review queue" }]}
      />

      <InlineFeedback feedback={feedback} onDismiss={() => setFeedback(null)} />

      <div className="flex gap-2 border-b border-border pb-3">
        <Button size="sm" variant={tab === "reports" ? "default" : "secondary"} onClick={() => setTab("reports")}>
          Activity reports ({pendingReports.length})
        </Button>
        <Button size="sm" variant={tab === "evidence" ? "default" : "secondary"} onClick={() => setTab("evidence")}>
          Evidence items ({pendingEvidence.length})
        </Button>
      </div>

      {tab === "reports" ? (
        pendingReports.length === 0 ? (
          <Card><CardContent className="py-12 text-center text-sm text-ink-muted">All submitted activity reports have been reviewed.</CardContent></Card>
        ) : (
          <div className="space-y-4">
            {pendingReports.map((act) => {
              const rep = act.report!;
              const total = rep.girls + rep.boys + rep.teachers + rep.guests;
              return (
                <Card key={act.id}>
                  <CardHeader>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <CardTitle>{act.title}</CardTitle>
                        <CardDescription>
                          {getSchoolName(act.schoolId)} · Pillar {act.pillarNumber} · Conducted {formatDisplayDate(rep.conductedOn)} · by {getUserName(act.teacherId)}
                        </CardDescription>
                      </div>
                      <StatusLabel status={rep.status} />
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid gap-3 sm:grid-cols-5 text-center">
                      <div className="rounded border border-border bg-surface-subtle p-2.5"><p className="text-[11px] text-ink-muted">Girls</p><p className="text-base font-semibold tabular-nums">{rep.girls}</p></div>
                      <div className="rounded border border-border bg-surface-subtle p-2.5"><p className="text-[11px] text-ink-muted">Boys</p><p className="text-base font-semibold tabular-nums">{rep.boys}</p></div>
                      <div className="rounded border border-border bg-surface-subtle p-2.5"><p className="text-[11px] text-ink-muted">Teachers</p><p className="text-base font-semibold tabular-nums">{rep.teachers}</p></div>
                      <div className="rounded border border-border bg-surface-subtle p-2.5"><p className="text-[11px] text-ink-muted">Guests</p><p className="text-base font-semibold tabular-nums">{rep.guests}</p></div>
                      <div className="rounded border border-primary/25 bg-primary-soft p-2.5"><p className="text-[11px] text-primary font-medium">Total (BR-09)</p><p className="text-base font-semibold tabular-nums text-primary">{total}</p></div>
                    </div>
                    <div className="text-sm space-y-1">
                      <p><strong>Outcome:</strong> {rep.outcomeText}</p>
                      <p className="text-ink-muted"><strong>What students learnt:</strong> {rep.whatStudentsLearnt}</p>
                    </div>
                    <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-end">
                      <div className="flex-1 space-y-1.5">
                        <Label htmlFor={`rn-${act.id}`}>Review note / return reason</Label>
                        <Input
                          id={`rn-${act.id}`}
                          placeholder="Required when returning with a reason (BR-11 keeps original due date)."
                          value={notes[act.id] ?? ""}
                          onChange={(e) => setNotes((p) => ({ ...p, [act.id]: e.target.value }))}
                        />
                      </div>
                      <div className="flex gap-2">
                        <Button variant="secondary" onClick={() => setFeedback(reviewActivityReport(act.id, "return", notes[act.id]))}>
                          <RotateCcw className="h-4 w-4" />
                          Return with reason
                        </Button>
                        <Button onClick={() => setFeedback(reviewActivityReport(act.id, "accept", notes[act.id]))}>
                          <CheckCircle2 className="h-4 w-4" />
                          Accept report
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )
      ) : pendingEvidence.length === 0 ? (
        <Card><CardContent className="py-12 text-center text-sm text-ink-muted">All added evidence items have been verified.</CardContent></Card>
      ) : (
        <div className="space-y-4">
          {pendingEvidence.map((ev) => (
            <Card key={ev.id}>
              <CardContent className="p-5 space-y-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h3 className="text-base font-semibold text-ink">{ev.title}</h3>
                    <p className="text-xs text-ink-muted">
                      {getSchoolName(ev.schoolId)} · Dated {formatDisplayDate(ev.evidenceOn)}
                      {ev.hasStudentMedia ? " · Contains student media (consent confirmed)" : ""}
                    </p>
                    {ev.url && (
                      <a href={ev.url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                        Open school-drive link <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                  <StatusLabel status={ev.status} />
                </div>
                <div className="flex flex-col gap-3 border-t border-border pt-3 sm:flex-row sm:items-end">
                  <div className="flex-1 space-y-1.5">
                    <Label htmlFor={`evn-${ev.id}`}>Verification note / return reason</Label>
                    <Input
                      id={`evn-${ev.id}`}
                      placeholder="Enter reason if returning evidence for correction."
                      value={notes[ev.id] ?? ""}
                      onChange={(e) => setNotes((p) => ({ ...p, [ev.id]: e.target.value }))}
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button variant="secondary" onClick={() => setFeedback(reviewEvidenceItem(ev.id, "return", notes[ev.id]))}>
                      Return with reason
                    </Button>
                    <Button onClick={() => setFeedback(reviewEvidenceItem(ev.id, "accept", notes[ev.id]))}>
                      Verify &amp; accept
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export function MentorSchoolSummaryDemo({ schoolId }: { schoolId: string }) {
  const { state, getUserName, toggleActionStatus } = useDemo();
  const school = state.schools.find((s) => s.id === schoolId);
  if (!school) {
    return <PageHeader title="School not found" description="Not assigned in demo session." />;
  }

  const checkIns = state.checkIns.filter((c) => c.schoolId === schoolId);
  const actions = state.actions.filter((a) => a.schoolId === schoolId);
  const visits = state.visits.filter((v) => v.schoolId === schoolId);
  const recoveries = state.recoveryPlans.filter((r) => r.schoolId === schoolId);

  return (
    <div className="space-y-6">
      <PageHeader
        title={school.name}
        description={`Mentor summary · ${school.city}, ${school.state}`}
        breadcrumbs={[
          { label: "Mentor workspace", href: "/mentor" },
          { label: school.name },
        ]}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="secondary" size="sm">
              <Link href={`/school/${school.id}/scorecards/q1`}>View scorecard</Link>
            </Button>
            <Button asChild size="sm">
              <Link href={`/mentor/schools/${school.id}/check-ins/new`}>
                <ClipboardCheck className="h-4 w-4" />
                Log check-in
              </Link>
            </Button>
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Recent weekly check-ins</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {checkIns.length === 0 && <p className="text-sm text-ink-muted">No check-ins logged yet.</p>}
            {checkIns.map((ci) => (
              <div key={ci.id} className="rounded-md border border-border bg-surface-subtle/40 p-3.5 text-xs space-y-1.5">
                <p className="font-semibold text-ink">{formatDisplayDate(ci.heldOn)}</p>
                <p><strong>Done:</strong> {ci.done}</p>
                <p><strong>Due:</strong> {ci.due}</p>
                <p><strong>Blocked:</strong> {ci.blocked}</p>
                <p className="text-primary"><strong>Next step:</strong> {ci.nextStep}</p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Follow-up actions &amp; recovery</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              {actions.map((a) => (
                <div key={a.id} className="flex items-center justify-between gap-2 rounded border border-border p-3 text-xs">
                  <div>
                    <p className="font-medium text-ink">{a.title}</p>
                    <p className="text-ink-muted">{getUserName(a.ownerId)} · Due {formatDisplayDate(a.dueOn)}</p>
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => toggleActionStatus(a.id)}>
                    {a.status === "done" ? "Reopen" : "Mark done"}
                  </Button>
                </div>
              ))}
            </div>
            {recoveries.length > 0 && (
              <div className="border-t border-border pt-3 space-y-2">
                <p className="text-xs font-semibold text-ink">Active 30-day recovery plans</p>
                {recoveries.map((r) => (
                  <div key={r.id} className="rounded border border-attention/30 bg-attention-soft/40 p-3 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">Pillar {r.pillarNumber} — {PILLARS[r.pillarNumber - 1]?.shortName}</span>
                      <StatusLabel status={r.status} />
                    </div>
                    <p>{r.cause}</p>
                    <p className="text-ink-muted">Target: {r.expectedResult} · Due {formatDisplayDate(r.dueOn)}</p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {visits.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Latest monthly visit ({formatDisplayDate(visits[0]!.heldOn)})</CardTitle>
            <CardDescription>{visits[0]!.observation}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {visits[0]!.pillarNotes.map((pn) => (
              <div key={pn.pillarNumber} className="rounded-md border border-border p-3 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-ink">P{pn.pillarNumber} {PILLARS[pn.pillarNumber - 1]?.shortName}</span>
                  <Badge variant="neutral">{pn.doneCount}/{pn.plannedCount} done</Badge>
                </div>
                <p className="text-ink-muted">{pn.mainResult}</p>
                {pn.helpNeeded !== "None." && (
                  <p className="text-attention font-medium">Help: {pn.helpNeeded}</p>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export function MentorCheckInFormDemo({ schoolId }: { schoolId: string }) {
  const { state, logCheckIn, getSchoolName } = useDemo();
  const [done, setDone] = React.useState("");
  const [due, setDue] = React.useState("");
  const [blocked, setBlocked] = React.useState("");
  const [nextStep, setNextStep] = React.useState("");
  const [actionTitle, setActionTitle] = React.useState("");
  const [actionOwnerId, setActionOwnerId] = React.useState("u-h-coord");
  const [actionDueOn, setActionDueOn] = React.useState("2027-01-09");
  const [feedback, setFeedback] = React.useState<{ ok: boolean; message: string } | null>(null);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = logCheckIn({ schoolId, done, due, blocked, nextStep, actionTitle, actionOwnerId, actionDueOn });
    setFeedback(res);
    if (res.ok) {
      setDone("");
      setDue("");
      setBlocked("");
      setNextStep("");
      setActionTitle("");
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <PageHeader
        title="Log weekly check-in"
        description={`Weekly mentor touchpoint for ${getSchoolName(schoolId)}.`}
        breadcrumbs={[
          { label: "Mentor workspace", href: "/mentor" },
          { label: getSchoolName(schoolId), href: `/mentor/schools/${schoolId}` },
          { label: "New check-in" },
        ]}
      />

      <InlineFeedback feedback={feedback} onDismiss={() => setFeedback(null)} />

      <Card>
        <form onSubmit={onSubmit}>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="ci-done">What was completed this week?</Label>
              <Textarea id="ci-done" required value={done} onChange={(e) => setDone(e.target.value)} placeholder="Activities delivered, reports submitted, progress highlights..." />
              <PrivacyHint />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ci-due">What is due or overdue?</Label>
              <Textarea id="ci-due" value={due} onChange={(e) => setDue(e.target.value)} placeholder="Pending reports, approvals or evidence items..." />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ci-blocked">Any blockers?</Label>
              <Textarea id="ci-blocked" value={blocked} onChange={(e) => setBlocked(e.target.value)} placeholder="Scheduling clashes, device readiness or staffing constraints..." />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ci-next">Agreed next step</Label>
              <Textarea id="ci-next" required value={nextStep} onChange={(e) => setNextStep(e.target.value)} placeholder="Clear next step before next week's check-in..." />
            </div>

            <div className="border-t border-border pt-4 space-y-3">
              <p className="text-sm font-semibold text-ink">Optional follow-up action</p>
              <div className="space-y-1.5">
                <Label htmlFor="ci-action">Action title</Label>
                <Input id="ci-action" value={actionTitle} onChange={(e) => setActionTitle(e.target.value)} placeholder="e.g., Share verified parent session attendance total" />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="ci-owner">Owner</Label>
                  <select id="ci-owner" value={actionOwnerId} onChange={(e) => setActionOwnerId(e.target.value)} className="flex h-10 w-full rounded-md border border-border bg-surface px-3 text-sm">
                    {state.users.map((u) => (
                      <option key={u.id} value={u.id}>{u.fullName}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ci-due-date">Due date</Label>
                  <Input id="ci-due-date" type="date" value={actionDueOn} onChange={(e) => setActionDueOn(e.target.value)} />
                </div>
              </div>
            </div>
          </CardContent>
          <div className="flex justify-end gap-2 border-t border-border px-5 py-3.5 bg-surface-subtle/50 rounded-b-lg">
            <Button asChild variant="secondary"><Link href={`/mentor/schools/${schoolId}`}>Cancel</Link></Button>
            <Button type="submit">Save check-in</Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
