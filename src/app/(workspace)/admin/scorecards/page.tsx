import { AdminScorecardsDemo } from "@/components/demo/admin-views";
import { PhaseModulePage } from "@/components/shared/phase-module-page";
import { isDemoMode } from "@/lib/env";

export default function AdminScorecardsPage() {
  if (isDemoMode()) return <AdminScorecardsDemo />;
  return (
    <PhaseModulePage
      title="Score release"
      description="Verify dual-signed quarterly scorecards and release immutable versions."
      screenId="A06"
      phase="Phase 5 — Performance"
      breadcrumbs={[{ label: "Overview", href: "/admin" }, { label: "Score release" }]}
      backHref="/admin"
      details={["Released scorecards are frozen permanently (BR-13)."]}
    />
  );
}
