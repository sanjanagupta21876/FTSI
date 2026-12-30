import { SchoolPlan } from "@/components/workspace/school";
import { isDemoMode } from "@/lib/env";
import { PhaseModulePage } from "@/components/shared/phase-module-page";

export default async function SchoolPlanPage({ params }: { params: Promise<{ schoolId: string }> }) {
  const { schoolId } = await params;
  if (isDemoMode()) return <SchoolPlan schoolId={schoolId} />;
  return (
    <PhaseModulePage
      title="Year plan"
      description="Annual school goals, six-pillar targets, suggested vs agreed values and principal approval."
      screenId="C04"
      phase="Phase 3 — Programme implementation"
      breadcrumbs={[{ label: "School", href: `/school/${schoolId}` }, { label: "Year plan" }]}
      backHref={`/school/${schoolId}`}
      details={[
        "BR-05 validates goals, targets for all six pillars and Q1 activity per active pillar.",
        "Principal approves or returns with a reason; prior versions remain readable.",
      ]}
    />
  );
}
