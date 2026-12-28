"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateProfileSchema, type UpdateProfileInput } from "../schema";
import { updateMyProfileAction } from "../actions";

export function ProfileForm({
  initialFullName,
  initialPhone,
  initialDigestEnabled,
  email,
}: {
  initialFullName: string;
  initialPhone: string;
  initialDigestEnabled: boolean;
  email: string;
}) {
  const [saved, setSaved] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const form = useForm<UpdateProfileInput>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: {
      fullName: initialFullName,
      phone: initialPhone,
      digestEnabled: initialDigestEnabled,
    },
  });

  const onSubmit = async (values: UpdateProfileInput) => {
    setSaved(false);
    setError(null);
    const res = await updateMyProfileAction(values);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setSaved(true);
  };

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5 max-w-lg" noValidate>
      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-md border border-danger/25 bg-danger-soft px-3 py-2.5 text-sm text-danger">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {saved && (
        <div role="status" className="flex items-start gap-2 rounded-md border border-success/25 bg-success-soft px-3 py-2.5 text-sm text-success">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Profile preferences saved.</span>
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="profile-email">Email address</Label>
        <Input id="profile-email" value={email} disabled readOnly />
        <p className="text-xs text-ink-muted">Managed through your Merapath invitation.</p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="profile-name">Full name</Label>
        <Input id="profile-name" {...form.register("fullName")} />
        {form.formState.errors.fullName && (
          <p className="text-xs text-danger">{form.formState.errors.fullName.message}</p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="profile-phone">Phone number (optional)</Label>
        <Input id="profile-phone" inputMode="tel" placeholder="+91 98000 00000" {...form.register("phone")} />
      </div>

      <label className="flex items-start gap-3 rounded-md border border-border bg-surface-subtle/60 p-3.5 cursor-pointer">
        <input
          type="checkbox"
          className="mt-0.5 h-4 w-4 rounded border-border text-primary accent-primary"
          {...form.register("digestEnabled")}
        />
        <span className="space-y-0.5">
          <span className="block text-sm font-medium text-ink">Daily email digest</span>
          <span className="block text-xs text-ink-muted">
            Receive one 07:00 IST summary of open reviews, due reports and overdue items. Required approval emails cannot be turned off.
          </span>
        </span>
      </label>

      <Button type="submit" disabled={form.formState.isSubmitting}>
        {form.formState.isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
        Save profile
      </Button>
    </form>
  );
}
