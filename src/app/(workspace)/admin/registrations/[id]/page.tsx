import { AdminRegistration } from "@/components/demo/registrations";
import { NoPermissionState } from "@/components/shared/states";
import { addRegistrationNoteAction, askRegistrationAction, approveRegistrationAction, declineRegistrationAction, markRegistrationContactedAction } from "@/features/registrations/actions";
import { RegistrationPage } from "@/features/registrations/components/registration-page";
import { getRegistration } from "@/features/registrations/queries";
import { requireInternalRole } from "@/lib/auth/guards";
import { isDemoMode } from "@/lib/env";

export default async function AdminRegistrationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (isDemoMode()) return <AdminRegistration id={id} />;
  const { session, permitted } = await requireInternalRole(["admin", "ops"]);
  if (!session) return null;
  if (!permitted) return <NoPermissionState message="Only Admin and Operations can open registrations." backHref="/admin" backLabel="Back to overview" />;
  const found = await getRegistration(id);
  if (!found) return <NoPermissionState message="We could not find that registration." backHref="/admin/registrations" backLabel="Back to registrations" />;
  return (
    <RegistrationPage
      {...found}
      actions={{ addNote: addRegistrationNoteAction, markContacted: markRegistrationContactedAction, decline: declineRegistrationAction, approve: approveRegistrationAction, ask: askRegistrationAction }}
    />
  );
}
