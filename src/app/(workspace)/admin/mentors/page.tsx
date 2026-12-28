import { AdminMentorsDemo } from "@/components/demo/admin-views";
import { PhaseModulePage } from "@/components/shared/phase-module-page";
import { isDemoMode } from "@/lib/env";

export default function AdminMentorsPage() {
  if (isDemoMode()) return <AdminMentorsDemo />;
  return (
    <PhaseModulePage
      title="Mentor allocation"
      description="Review mentor load, propose assignments, approve transfers and record handovers."
      screenId="A04"
      phase="Phase 2 — School operations"
      breadcrumbs={[{ label: "Overview", href: "/admin" }, { label: "Mentor allocation" }]}
      backHref="/admin"
      details={[
        "Operations proposes mentor assignments; Programme Director approves or ends them.",
        "Unique index enforces one active mentor per school at any time.",
      ]}
    />
  );
}
