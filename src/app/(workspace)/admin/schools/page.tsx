import { AdminSchoolsDemo } from "@/components/demo/admin-views";
import { PhaseModulePage } from "@/components/shared/phase-module-page";
import { isDemoMode } from "@/lib/env";

export default function AdminSchoolsPage() {
  if (isDemoMode()) return <AdminSchoolsDemo />;
  return (
    <PhaseModulePage
      title="Schools"
      description="Search, filter and register participating FTSI schools."
      screenId="A02"
      phase="Phase 2 — School operations"
      breadcrumbs={[{ label: "Overview", href: "/admin" }, { label: "Schools" }]}
      backHref="/admin"
      details={[
        "Create schools via idempotent rpc_create_school() with automatic onboarding checklist seeding.",
        "Search and filter by lifecycle stage, board, city and state.",
        "Strict Ops and Admin write checks enforced server-side and in PostgreSQL.",
      ]}
    />
  );
}
