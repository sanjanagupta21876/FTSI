import { SchoolEvidence } from "@/components/workspace/school-evidence";
import { isDemoMode } from "@/lib/env";
import { PhaseModulePage } from "@/components/shared/phase-module-page";

export default async function SchoolEvidencePage({ params }: { params: Promise<{ schoolId: string }> }) {
  const { schoolId } = await params;
  if (isDemoMode()) return <SchoolEvidence schoolId={schoolId} />;
  return (
    <PhaseModulePage
      title="Evidence pack"
      description="28-item evidence checklist linked to activities and pillars using school-held drive links."
      screenId="C09"
      phase="Phase 4 — Monitoring"
      breadcrumbs={[{ label: "School", href: `/school/${schoolId}` }, { label: "Evidence" }]}
      backHref={`/school/${schoolId}`}
      details={[
        "BR-10: Student media must use a verified https:// school-drive link with consent confirmed.",
        "Only mentor-accepted evidence enters the final evidence pack index.",
      ]}
    />
  );
}
