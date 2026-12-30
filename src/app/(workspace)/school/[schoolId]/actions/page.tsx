import { SchoolActions } from "@/components/workspace/school-actions";
import { isDemoMode } from "@/lib/env";
import { PhaseModulePage } from "@/components/shared/phase-module-page";

export default async function SchoolActionsPage({ params }: { params: Promise<{ schoolId: string }> }) {
  const { schoolId } = await params;
  if (isDemoMode()) return <SchoolActions schoolId={schoolId} />;
  return (
    <PhaseModulePage
      title="Actions and recovery plans"
      description="Track follow-up actions from audits, check-ins and visits plus 30-day recovery plans."
      screenId="C11"
      phase="Phase 4 — Monitoring"
      breadcrumbs={[{ label: "School", href: `/school/${schoolId}` }, { label: "Actions & recovery" }]}
      backHref={`/school/${schoolId}`}
      details={[
        "BR-12: Recovery plans have one owner, one date within 30 days and one expected result.",
        "Missed recovery plans escalate automatically to Principal, Mentor and Programme Director.",
      ]}
    />
  );
}
