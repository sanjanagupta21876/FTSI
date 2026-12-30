import { AdminRegistrations } from "@/components/demo/registrations";
import { NoPermissionState } from "@/components/shared/states";
import { RegistrationsPage } from "@/features/registrations/components/registrations-page";
import { listRegistrations } from "@/features/registrations/queries";
import { requireInternalRole } from "@/lib/auth/guards";
import { isDemoMode } from "@/lib/env";

export default async function AdminRegistrationsPage() {
  if (isDemoMode()) return <AdminRegistrations />;
  const { session, permitted } = await requireInternalRole(["admin", "ops"]);
  if (!session) return null;
  if (!permitted) return <NoPermissionState message="Only Admin and Operations can open registrations." backHref="/admin" backLabel="Back to overview" />;
  return <RegistrationsPage requests={await listRegistrations()} />;
}
