import { SchoolTeam } from "@/components/demo/school-team";
import { isDemoMode } from "@/lib/env";
import { PhaseModulePage } from "@/components/shared/phase-module-page";

export default async function SchoolTeamPage({ params }: { params: Promise<{ schoolId: string }> }) {
  const { schoolId } = await params;
  if (isDemoMode()) return <SchoolTeam schoolId={schoolId} />;
  return (
    <PhaseModulePage
      title="Team and classes"
      description="Manage school staff roles, pillar leads, class sections and student club chapters."
      screenId="C02"
      phase="Phase 2 — School operations"
      breadcrumbs={[{ label: "School", href: `/school/${schoolId}` }, { label: "Team & classes" }]}
      backHref={`/school/${schoolId}`}
      details={[
        "Database trigger enforces a maximum of 2 pillars led per person per session [E, T7].",
        "One active Principal and one active Coordinator per school.",
        "Club chapters store teacher champions only — no student leads or names.",
      ]}
    />
  );
}
