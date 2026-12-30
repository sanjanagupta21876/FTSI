"use client";

import * as React from "react";
import Link from "next/link";
import { ActionButton, ActionForm, Facts, Field, Muted, ReasonButton, Section } from "@/components/shared/kit";
import { PageHeader } from "@/components/shared/page-header";
import { NoPermissionState } from "@/components/shared/states";
import { StatusLabel } from "@/components/shared/status-label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { can } from "@/lib/auth/permissions";
import { OPERATING_CYCLE, PILLARS } from "@/lib/constants/pillars";
import { formatDisplayDate } from "@/lib/dates";
import { clearDraft } from "@/lib/form-draft";
import { ACTIVITY_TYPES, activityNext, canWorkOnActivity, cyclePosition } from "@/lib/workspace/selectors";
import type { ActivityRecord } from "@/lib/workspace/types";
import { useWorkspace } from "./context";
import { HelpThread } from "./help";
import { ReportDecision, ReportFacts } from "./reviews";
import { ReportButton, UpdateButton, reportDraftKey } from "./school-forms";

export function ActivityDecision({ activity: a }: { activity: ActivityRecord }) {
  const { session, run } = useWorkspace();
  if (a.status !== "submitted" || !can(session.role, "activity.decide")) return null;
  return (
    <div className="flex flex-wrap gap-2">
      <ActionButton size="sm" onAction={() => run("decideActivity", { id: a.id, approve: true })}>Approve<span className="sr-only"> {a.title}</span></ActionButton>
      <ReasonButton label="Return" title="Return this activity?" description={a.title} onSubmit={(reason) => run("decideActivity", { id: a.id, approve: false, reason })} />
    </div>
  );
}

function WriteChange({ activity: a, label, primary }: { activity: ActivityRecord; label: string; primary?: boolean }) {
  const { state, run } = useWorkspace();
  const text = state.improvements.find((i) => i.activityId === a.id)?.text ?? a.report?.whatToChange;
  return (
    <Modal title="One change for next time" description="The teacher and the mentor agree it. The school sees it when it plans this activity again." trigger={<Button size="sm" variant={primary ? "default" : "secondary"}>{label}</Button>}>
      {(close) => (
        <ActionForm submitLabel="Save change" onDone={close} onSubmit={(v) => run("proposeImprovement", { id: a.id, text: v.text("text") })}>
          <Field label="What should the school change?" hint="Do not enter student names or contact details."><Textarea name="text" defaultValue={text} maxLength={300} /></Field>
        </ActionForm>
      )}
    </Modal>
  );
}

/** The one main button, for the person who has to act now. Nobody else sees a button here. */
function MainAction({ activity: a, mine, href }: { activity: ActivityRecord; mine: boolean; href: string }) {
  const { state, session, run } = useWorkspace();
  const mentor = can(session.role, "report.review");
  const improvement = state.improvements.find((i) => i.activityId === a.id);
  if (a.status === "submitted") return <ActivityDecision activity={a} />;
  if (a.status === "report_submitted") return mentor ? <ReportDecision activity={a} /> : null;
  if (a.status === "accepted" && !improvement?.agreedAt && (mine || mentor)) {
    if (!improvement) return <WriteChange activity={a} label="Write the change" primary />;
    if ((improvement.proposedSide === "mentor") === mentor) return <WriteChange activity={a} label="Edit my proposal" />;
    return <div className="flex flex-wrap gap-2"><ActionButton size="sm" onAction={() => run("agreeImprovement", { id: a.id })}>Agree</ActionButton><WriteChange activity={a} label="Write another" /></div>;
  }
  if (!mine) return null;
  if (a.status === "draft") return <Button asChild size="sm"><Link href={`${href}/edit`}>Continue the plan</Link></Button>;
  if (a.status === "report_due") return <ReportButton activity={a} />;
  return a.status === "approved" ? <UpdateButton activity={a} /> : null;
}

export function SchoolActivity({ schoolId, id }: { schoolId: string; id: string }) {
  const { state, session, user, run } = useWorkspace();
  const a = state.activities.find((x) => x.id === id && x.schoolId === schoolId);
  const status = a?.status;
  // A report that arrived, although the answer was lost, leaves no copy behind on the device.
  React.useEffect(() => {
    if (status && status !== "report_due") clearDraft(reportDraftKey(id, user.id));
  }, [id, status, user.id]);
  if (!a) return <NoPermissionState message="We could not find that activity." backHref={`/school/${schoolId}/activities`} backLabel="Back to activities" />;

  const active = state.schools.find((s) => s.id === schoolId)?.status === "active";
  const at = cyclePosition(a);
  const mine = active && canWorkOnActivity(state, session, a);
  const open = ["approved", "report_due"].includes(a.status);
  const cancellable = active && !a.report && (open || a.status === "draft" || a.status === "submitted") && (mine || can(session.role, "activity.decide"));
  const next = activityNext(state, a);
  const improvement = state.improvements.find((i) => i.activityId === a.id);
  const teacher = state.users.find((u) => u.id === a.teacherId)?.fullName;
  const reason = a.status === "draft" ? a.returnReason : a.status === "report_due" ? a.report?.reviewNote : undefined;
  return (
    <div className="max-w-5xl space-y-5">
      <PageHeader title={a.title} description={`${PILLARS[a.pillarNumber - 1]?.name}. ${ACTIVITY_TYPES[a.type].label}.`} breadcrumbs={[{ label: "Activities", href: `/school/${schoolId}/activities` }, { label: a.title }]} actions={<StatusLabel status={a.status} />} />
      {at >= 0 && (
        <ol aria-label="Activity steps" className="grid grid-cols-5 gap-1.5 sm:gap-2">
          {OPERATING_CYCLE.map((c, i) => <li key={c} aria-current={i === at ? "step" : undefined} className={`border-t-4 pt-1.5 text-xs sm:text-sm ${i <= at ? "border-primary text-ink" : "border-surface-muted text-ink-muted"} ${i === at ? "font-semibold" : ""}`}>{c}</li>)}
        </ol>
      )}

      {next && active && (
        <section aria-label="What is needed now" className="space-y-3 rounded-lg border border-primary/30 bg-primary-soft p-4 sm:p-5">
          <div><p className="text-xs font-medium text-ink-muted">Now: {next.who}</p><p className="mt-0.5 font-medium text-ink">{next.need}</p></div>
          {reason && <p className="rounded-md bg-surface px-3 py-2 text-sm text-ink"><span className="font-medium">Reason it came back: </span>{reason}</p>}
          {a.status === "accepted" && improvement && <p className="rounded-md bg-surface px-3 py-2 text-sm text-ink"><span className="font-medium">{improvement.proposedByName}: </span>{improvement.text}</p>}
          <MainAction activity={a} mine={mine} href={`/school/${schoolId}/activities/${a.id}`} />
        </section>
      )}
      {a.cancelReason && <Section title="Why it was cancelled"><p className="text-sm">{a.cancelReason}</p></Section>}
      {improvement?.agreedAt && <Section title="Change for next time"><p className="text-sm text-ink">{improvement.text}</p><p className="mt-1 text-xs text-ink-muted">Agreed by {improvement.proposedByName} and {improvement.agreedByName} on {formatDisplayDate(improvement.agreedAt)}.</p></Section>}

      {a.report && (
        <Section title="Report">
          <ReportFacts activity={a} />
          {a.status !== "report_due" && a.report.reviewNote && <p className="mt-4 border-t border-border pt-3 text-sm"><span className="text-ink-muted">Mentor feedback: </span>{a.report.reviewNote}</p>}
        </Section>
      )}
      {(a.updates.length > 0 || (mine && a.status === "report_due")) && (
        <Section title="Updates" action={mine && a.status === "report_due" && <UpdateButton activity={a} />}>
          {!a.updates.length && <Muted>No updates yet.</Muted>}
          <ul className="space-y-2 text-sm">{a.updates.map((u) => <li key={u.id}>{u.text} <span className="text-xs text-ink-muted">{u.byName}, {formatDisplayDate(u.at)}</span></li>)}</ul>
        </Section>
      )}
      <Section title="Plan">
        <Facts items={[["Goal", a.objective], ["Result", a.expectedOutcome], ["Date and time", `${formatDisplayDate(a.plannedOn)}, ${a.startTime}`], ["Venue", a.venue], ["Teacher", teacher], ["Classes", a.sectionsCovered.join(", ") || "Teachers only"], ...(a.linkedPillars.length ? [["Also supports", a.linkedPillars.map((n) => PILLARS[n - 1]?.shortName).join(", ")] as [string, string]] : []), ...(a.clashOverrideReason ? [["Reason for a blocked date", a.clashOverrideReason] as [string, string]] : []), ...(a.approvedByName ? [["Approved by", a.approvedByName] as [string, string]] : [])]} />
        <ul className="mt-5 grid gap-2 border-t border-border pt-4 text-sm sm:grid-cols-2 sm:gap-x-8">{a.checks.map((c) => <li key={c.key} className="flex items-start justify-between gap-3"><span>{c.label}{!c.isDone && c.notNeededReason && <span className="block text-xs text-ink-muted">{c.notNeededReason}</span>}</span><Badge variant={c.isDone ? "success" : "neutral"}>{c.isDone ? "Done" : c.notNeededReason ? "Not needed" : "Open"}</Badge></li>)}</ul>
      </Section>
      <HelpThread schoolId={schoolId} activityId={a.id} />
      {cancellable && <ReasonButton label="Cancel activity" title="Cancel this activity?" description="It stays in the records as cancelled." variant="ghost" onSubmit={(why) => run("cancelActivity", { id: a.id, reason: why })} />}
    </div>
  );
}
