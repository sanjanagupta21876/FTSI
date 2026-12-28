import { MentorReviewsDemo } from "@/components/demo/mentor-views";
import { PhaseModulePage } from "@/components/shared/phase-module-page";
import { isDemoMode } from "@/lib/env";

export default function MentorReviewsPage() {
  if (isDemoMode()) return <MentorReviewsDemo />;
  return (
    <PhaseModulePage
      title="Review queue"
      description="Review submitted activity reports and evidence items across your assigned schools."
      screenId="M04"
      phase="Phase 4 — Monitoring"
      breadcrumbs={[{ label: "Mentor workspace", href: "/mentor" }, { label: "Review queue" }]}
      backHref="/mentor"
      details={["Accept or return with one clear reason."]}
    />
  );
}
