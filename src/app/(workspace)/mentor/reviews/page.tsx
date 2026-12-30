import { MentorReviews } from "@/components/workspace/mentor";
import { PhaseModulePage } from "@/components/shared/phase-module-page";
import { isDemoMode } from "@/lib/env";

export default function MentorReviewsPage() {
  if (isDemoMode()) return <MentorReviews />;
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
