import { MentorCheckInFormDemo } from "@/components/demo/mentor-views";
import { PhaseModulePage } from "@/components/shared/phase-module-page";
import { isDemoMode } from "@/lib/env";

export default async function MentorCheckInNewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (isDemoMode()) return <MentorCheckInFormDemo schoolId={id} />;
  return (
    <PhaseModulePage
      title="Weekly check-in"
      description="Record done, due, blocked and next steps with optional follow-up actions."
      screenId="M03"
      phase="Phase 4 — Monitoring"
      breadcrumbs={[{ label: "Mentor workspace", href: "/mentor" }, { label: "School summary", href: `/mentor/schools/${id}` }, { label: "New check-in" }]}
      backHref={`/mentor/schools/${id}`}
      backLabel="Back to school summary"
      details={["Free-text fields display the standard student privacy hint."]}
    />
  );
}
