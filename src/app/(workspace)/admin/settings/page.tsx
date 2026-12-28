import { AdminSettingsDemo } from "@/components/demo/admin-views";
import { PhaseModulePage } from "@/components/shared/phase-module-page";
import { isDemoMode } from "@/lib/env";

export default function AdminSettingsPage() {
  if (isDemoMode()) return <AdminSettingsDemo />;
  return (
    <PhaseModulePage
      title="Reference data and settings"
      description="Manage programme toolkit versions, working-day rules, target templates and holiday defaults."
      screenId="A07"
      phase="Phase 5 — Performance"
      breadcrumbs={[{ label: "Overview", href: "/admin" }, { label: "Settings & data" }]}
      backHref="/admin"
      details={["Targets, weights, dates and question versions live in database tables."]}
    />
  );
}
