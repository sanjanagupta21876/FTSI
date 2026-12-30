import { SchoolLab } from "@/components/workspace/school";
import { isDemoMode } from "@/lib/env";
import { PhaseModulePage } from "@/components/shared/phase-module-page";

export default async function SchoolLabLogPage({ params }: { params: Promise<{ schoolId: string }> }) {
  const { schoolId } = await params;
  if (isDemoMode()) return <SchoolLab schoolId={schoolId} />;
  return (
    <PhaseModulePage
      title="Innovation lab utilisation log"
      description="Weekly record of timetabled versus used innovation lab periods (feeds Scorecard Area 6)."
      screenId="C10"
      phase="Phase 4 — Monitoring"
      breadcrumbs={[{ label: "School", href: `/school/${schoolId}` }, { label: "Lab log" }]}
      backHref={`/school/${schoolId}`}
      details={[
        "Database CHECK prevents used periods from exceeding timetabled periods.",
        "Zero timetabled periods display 'Not enough data', never 0%.",
      ]}
    />
  );
}
