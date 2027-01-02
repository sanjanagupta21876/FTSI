import { Badge } from "@/components/ui/badge";

const STATUS_MAP: Record<
  string,
  { label: string; variant: "neutral" | "primary" | "success" | "attention" | "danger" }
> = {
  new: { label: "New", variant: "attention" },
  contacted: { label: "Contacted", variant: "primary" },
  clarification: { label: "Question sent", variant: "attention" },
  declined: { label: "Declined", variant: "neutral" },

  review: { label: "With the Principal", variant: "primary" },
  changes: { label: "Change asked for", variant: "attention" },
  agreed: { label: "Ready to sign", variant: "attention" },
  ending: { label: "Ending soon", variant: "attention" },
  no_mou: { label: "No MOU yet", variant: "neutral" },

  prospect: { label: "Prospect", variant: "neutral" },
  onboarding: { label: "Onboarding", variant: "attention" },
  active: { label: "Active", variant: "success" },
  paused: { label: "Paused", variant: "attention" },
  closed: { label: "Closed", variant: "neutral" },

  draft: { label: "Draft", variant: "neutral" },
  verified: { label: "Mentor signed", variant: "primary" },
  principal_signed: { label: "Principal signed", variant: "primary" },
  locked: { label: "Locked", variant: "success" },

  submitted: { label: "Submitted", variant: "primary" },
  approved: { label: "Approved", variant: "success" },
  superseded: { label: "Superseded", variant: "neutral" },
  report_due: { label: "Report due", variant: "attention" },
  report_submitted: { label: "Report submitted", variant: "primary" },
  accepted: { label: "Accepted", variant: "success" },
  returned: { label: "Returned", variant: "danger" },
  cancelled: { label: "Cancelled", variant: "neutral" },

  added: { label: "In review", variant: "primary" },
  missing: { label: "Missing", variant: "neutral" },
  pending: { label: "Waiting", variant: "attention" },
  prepared: { label: "Not sent", variant: "attention" },
  expired: { label: "Expired", variant: "danger" },
  revoked: { label: "Cancelled", variant: "neutral" },
  completed: { label: "Completed", variant: "success" },
  waived: { label: "Waived", variant: "neutral" },

  scheduled: { label: "Planned", variant: "primary" },
  planned: { label: "Planned", variant: "neutral" },
  held: { label: "Held", variant: "primary" },

  open: { label: "Open", variant: "attention" },
  done: { label: "Done", variant: "success" },
  achieved: { label: "Achieved", variant: "success" },
  missed: { label: "Missed", variant: "danger" },
  replaced: { label: "Replaced", variant: "neutral" },

  ready: { label: "Awaiting signatures", variant: "primary" },
  signed: { label: "Signed", variant: "primary" },
  released: { label: "Released", variant: "success" },

  proposed: { label: "Proposed", variant: "attention" },
  ended: { label: "Ended", variant: "neutral" },
};

export function StatusLabel({ status }: { status: string }) {
  const meta = STATUS_MAP[status] ?? {
    label: status.replace(/_/g, " "),
    variant: "neutral" as const,
  };
  return <Badge variant={meta.variant}>{meta.label}</Badge>;
}

export function DueDateLabel({
  dueOn,
  isOverdue,
  isDueSoon,
}: {
  dueOn: string;
  isOverdue?: boolean;
  isDueSoon?: boolean;
}) {
  const variant = isOverdue ? "danger" : isDueSoon ? "attention" : "neutral";
  const prefix = isOverdue ? "Overdue · " : isDueSoon ? "Due soon · " : "Due ";
  return (
    <Badge variant={variant}>
      {prefix}
      {dueOn}
    </Badge>
  );
}
