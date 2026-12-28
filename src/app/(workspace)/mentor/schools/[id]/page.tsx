import { MentorSchoolSummaryDemo } from "@/components/demo/mentor-views";
import { PhaseModulePage } from "@/components/shared/phase-module-page";
import { isDemoMode } from "@/lib/env";

export default async function MentorSchoolSummaryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (isDemoMode()) return <MentorSchoolSummaryDemo schoolId={id} />;
  return (
    <PhaseModulePage
      title="Mentor school summary"
      description="School status, overdue work, six-pillar progress, monthly visits and open actions."
      screenId="M02"
      phase="Phase 4 — Monitoring"
      breadcrumbs={[{ label: "Mentor workspace", href: "/mentor" }, { label: id.slice(0, 8) }]}
      backHref="/mentor"
      details={["Strictly scoped to schools with an active mentor assignment."]}
    />
  );
}
