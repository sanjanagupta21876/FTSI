import { AdminUsersDemo } from "@/components/demo/admin-views";
import { PhaseModulePage } from "@/components/shared/phase-module-page";
import { isDemoMode } from "@/lib/env";

export default function AdminUsersPage() {
  if (isDemoMode()) return <AdminUsersDemo />;
  return (
    <PhaseModulePage
      title="Users and invitations"
      description="Send single-use 7-day invitations, revoke pending links and end staff access immediately."
      screenId="A05"
      phase="Phase 2 — School operations"
      breadcrumbs={[{ label: "Overview", href: "/admin" }, { label: "Users & invitations" }]}
      backHref="/admin"
      details={["Invitation tokens are stored only as SHA-256 hashes (token_hash)."]}
    />
  );
}
