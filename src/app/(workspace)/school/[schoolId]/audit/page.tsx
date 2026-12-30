import { SchoolAudit } from "@/components/workspace/school-audit";
import { isDemoMode } from "@/lib/env";
import { PhaseModulePage } from "@/components/shared/phase-module-page";

export default async function SchoolAuditPage({ params }: { params: Promise<{ schoolId: string }> }) {
  const { schoolId } = await params;
  if (isDemoMode()) return <SchoolAudit schoolId={schoolId} />;
  return (
    <PhaseModulePage
      title="Readiness audit"
      description="Six pillar sections, 18 questions, survey totals, top three gaps and dual-signed baseline lock."
      screenId="C03"
      phase="Phase 3 — Programme implementation"
      breadcrumbs={[{ label: "School", href: `/school/${schoolId}` }, { label: "Readiness audit" }]}
      backHref={`/school/${schoolId}`}
      details={[
        "Partly and No responses require a short note (database CHECK constraint).",
        "Survey totals enforce a minimum of 5 respondents.",
        "BR-03 blocks locking until all 18 answers, 6 levels, 3 gaps and both signatures exist.",
      ]}
    />
  );
}
