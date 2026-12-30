"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Field } from "@/components/shared/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ActionResult } from "@/lib/errors";
import { addRoleAction, joinAction, setNewPasswordAction, leaveAccountAction } from "../join";

/** Sends one form, shows what went wrong, or opens the next page. */
function GoForm({ label, action, children }: { label: string; action: (values: Record<string, FormDataEntryValue>) => Promise<ActionResult<{ redirectTo: string }>>; children?: React.ReactNode }) {
  const router = useRouter();
  const [error, setError] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={async (event) => {
        event.preventDefault();
        if (pending) return;
        setPending(true);
        setError(null);
        const result = await action(Object.fromEntries(new FormData(event.currentTarget))).catch(() => null);
        if (result?.ok) {
          router.push(result.data.redirectTo);
          router.refresh();
          return;
        }
        setPending(false);
        setError(result?.message ?? "We could not reach the server. Check your connection and try again.");
      }}
    >
      {children}
      {error && <p role="alert" className="rounded-md border border-danger/25 bg-danger-soft px-3 py-2.5 text-sm text-danger">{error}</p>}
      <Button type="submit" className="w-full" disabled={pending}>{pending ? "Please wait…" : label}</Button>
    </form>
  );
}

function PasswordFields() {
  return (
    <>
      <Field label="Password" hint="At least 12 characters. A few unrelated words work well."><Input name="password" type="password" autoComplete="new-password" /></Field>
      <Field label="Password again"><Input name="confirmPassword" type="password" autoComplete="new-password" /></Field>
    </>
  );
}

export function JoinForm({ token, email, fullName }: { token: string; email: string; fullName: string }) {
  return (
    <GoForm label="Join" action={(values) => joinAction({ ...values, token })}>
      <Field label="Email address"><Input value={email} readOnly autoComplete="username" /></Field>
      <Field label="Full name"><Input name="fullName" defaultValue={fullName} autoComplete="name" /></Field>
      <PasswordFields />
    </GoForm>
  );
}

export function AddRoleForm({ token }: { token: string }) {
  return <GoForm label="Add this role to my account" action={() => addRoleAction({ token })} />;
}

export function NewPasswordForm() {
  return <GoForm label="Save new password" action={setNewPasswordAction}><PasswordFields /></GoForm>;
}

export function AnotherAccountForm() {
  return <form action={leaveAccountAction}><Button type="submit" variant="secondary" className="w-full">Sign out and use another account</Button></form>;
}
