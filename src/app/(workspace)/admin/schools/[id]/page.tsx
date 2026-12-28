import { AdminSchoolSetupDemo } from "@/components/demo/admin-views";
import { PhaseModulePage } from "@/components/shared/phase-module-page";
import { isDemoMode } from "@/lib/env";

export default async function SchoolSetupPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (isDemoMode()) return <AdminSchoolSetupDemo schoolId={id} />;
  return (
    <PhaseModulePage
      title="School setup & onboarding"
      description="School profile, academic session, class counts, mentor assignment and activation checklist."
      screenId="A03"
      phase="Phase 2 — School operations"
      breadcrumbs={[{ label: "Overview", href: "/admin" }, { label: "Schools", href: "/admin/schools" }, { label: id.slice(0, 8) }]}
      backHref="/admin/schools"
      backLabel="Back to schools"
      details={[
        "BR-01 blocks activation until every mandatory onboarding item is complete.",
        "One active academic session per school enforced by partial unique index.",
      ]}
    />
  );
}
