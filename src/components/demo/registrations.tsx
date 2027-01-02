"use client";

import { RegistrationStatusPage } from "@/features/registrations/components/registration-status";
import { NoPermissionState } from "@/components/shared/states";
import { RegisterForm } from "@/features/registrations/components/register-form";
import { RegistrationPage } from "@/features/registrations/components/registration-page";
import { RegistrationsPage } from "@/features/registrations/components/registrations-page";
import { findDuplicates } from "@/features/registrations/duplicates";
import { can } from "@/lib/auth/permissions";
import { DEMO_TODAY } from "@/lib/demo/clock";
import { useDemo } from "@/lib/demo/store";
import { useWorkspace } from "@/components/workspace/context";

export function DemoRegister() {
  const { register } = useDemo();
  return <RegisterForm today={DEMO_TODAY} submit={register} />;
}

export function DemoRegistrationStatus({ reference }: { reference: string }) {
  const { checkRegistration, answerRegistration } = useDemo();
  return <RegistrationStatusPage reference={reference} check={checkRegistration} answer={answerRegistration} />;
}

const NoAccess = () => <NoPermissionState message="Only Admin and Operations can open registrations." backHref="/admin" backLabel="Back to overview" />;

export function AdminRegistrations() {
  const { state, session } = useWorkspace();
  return can(session.role, "registration.manage") ? <RegistrationsPage requests={state.registrations} /> : <NoAccess />;
}

export function AdminRegistration({ id }: { id: string }) {
  const { state, session, run } = useWorkspace();
  if (!can(session.role, "registration.manage")) return <NoAccess />;
  const request = state.registrations.find((r) => r.id === id);
  if (!request) return <NoPermissionState message="We could not find that registration." backHref="/admin/registrations" backLabel="Back to registrations" />;
  return (
    <RegistrationPage
      request={request}
      duplicates={findDuplicates(request, state.schools.map((s) => ({ id: s.id, name: s.name, city: s.city, code: s.udiseCode })), state.registrations)}
      actions={{
        addNote: (input) => run("addRegistrationNote", input),
        markContacted: (input) => run("markRegistrationContacted", input),
        decline: (input) => run("declineRegistration", input),
        ask: (input) => run("askRegistration", input),
        approve: (input) => run("approveRegistration", input),
      }}
    />
  );
}
