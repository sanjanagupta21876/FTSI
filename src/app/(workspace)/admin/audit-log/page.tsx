import { AdminAuditLogDemo } from "@/components/demo/admin-views";
import { PhaseModulePage } from "@/components/shared/phase-module-page";
import { isDemoMode } from "@/lib/env";

export default function AdminAuditLogPage() {
  if (isDemoMode()) return <AdminAuditLogDemo />;
  return (
    <PhaseModulePage
      title="Audit log"
      description="Immutable append-only record of role changes, approvals, baseline locks and score releases."
      screenId="A08"
      phase="Phase 5 — Performance"
      breadcrumbs={[{ label: "Overview", href: "/admin" }, { label: "Audit log" }]}
      backHref="/admin"
      details={["Protected by trg_audit_log_immutable database trigger."]}
    />
  );
}
