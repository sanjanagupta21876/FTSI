import { SchoolApprovals } from "@/components/workspace/school";
import { isDemoMode } from "@/lib/env";
import { PhaseModulePage } from "@/components/shared/phase-module-page";

export default async function SchoolApprovalsPage({ params }: { params: Promise<{ schoolId: string }> }) {
  const { schoolId } = await params;
  if (isDemoMode()) return <SchoolApprovals schoolId={schoolId} />;
  return (
    <PhaseModulePage
      title="Approvals"
      description="One consolidated decision queue for the Principal or active approval delegate."
      screenId="C08"
      phase="Phase 3 — Programme implementation"
      breadcrumbs={[{ label: "School", href: `/school/${schoolId}` }, { label: "Approvals" }]}
      backHref={`/school/${schoolId}`}
      details={[
        "Nobody can approve their own activity (delegated approver required).",
        "Approval delegations display both principal and delegate names.",
      ]}
    />
  );
}
