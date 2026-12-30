"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, CheckCircle2, KeyRound, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  resetPasswordRequestSchema,
  signInSchema,
  type ResetPasswordRequestInput,
  type SignInInput,
} from "../schema";
import { requestPasswordResetAction, signInAction } from "../actions";

export function SignInForm({ disabled = false, next }: { disabled?: boolean; next?: string }) {
  const router = useRouter();
  const [mode, setMode] = React.useState<"signin" | "reset">("signin");
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [resetSent, setResetSent] = React.useState(false);

  const signInForm = useForm<SignInInput>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });

  const resetForm = useForm<ResetPasswordRequestInput>({
    resolver: zodResolver(resetPasswordRequestSchema),
    defaultValues: { email: "" },
  });

  const onSignIn = async (values: SignInInput) => {
    setServerError(null);
    const res = await signInAction({ ...values, next });
    if (!res.ok) {
      setServerError(res.message);
      return;
    }
    router.push(res.data.redirectTo);
    router.refresh();
  };

  const onReset = async (values: ResetPasswordRequestInput) => {
    setServerError(null);
    setResetSent(false);
    const res = await requestPasswordResetAction(values);
    if (!res.ok) {
      setServerError(res.message);
      return;
    }
    setResetSent(true);
  };

  if (mode === "reset") {
    return (
      <form onSubmit={resetForm.handleSubmit(onReset)} className="space-y-4" noValidate>
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-ink">Reset password</h2>
          <p className="text-sm text-ink-muted">
            Enter your invited email address. If an active account exists, we will send a reset link.
          </p>
        </div>

        {serverError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-danger/25 bg-danger-soft px-3 py-2.5 text-sm text-danger"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{serverError}</span>
          </div>
        )}

        {resetSent && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-md border border-success/25 bg-success-soft px-3 py-2.5 text-sm text-success"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>Reset instructions have been requested. Check your inbox.</span>
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="reset-email">Email address</Label>
          <Input
            id="reset-email"
            type="email"
            autoComplete="email"
            placeholder="name@school.edu.in"
            disabled={disabled || resetForm.formState.isSubmitting}
            {...resetForm.register("email")}
          />
          {resetForm.formState.errors.email && (
            <p className="text-xs text-danger">{resetForm.formState.errors.email.message}</p>
          )}
        </div>

        <Button
          type="submit"
          className="w-full"
          disabled={disabled || resetForm.formState.isSubmitting}
        >
          {resetForm.formState.isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
          Send reset link
        </Button>

        <button
          type="button"
          onClick={() => {
            setServerError(null);
            setResetSent(false);
            setMode("signin");
          }}
          className="w-full text-center text-sm font-medium text-primary hover:underline"
        >
          Back to sign in
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={signInForm.handleSubmit(onSignIn)} className="space-y-4" noValidate>
      <div className="space-y-1">
        <h2 className="text-lg font-semibold text-ink">Sign in to FTSI OS</h2>
        <p className="text-sm text-ink-muted">
          Invitation-only access for Merapath staff, mentors and participating schools.
        </p>
      </div>

      {serverError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-danger/25 bg-danger-soft px-3 py-2.5 text-sm text-danger"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{serverError}</span>
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="email">Email address</Label>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          placeholder="name@school.edu.in"
          disabled={disabled || signInForm.formState.isSubmitting}
          {...signInForm.register("email")}
        />
        {signInForm.formState.errors.email && (
          <p className="text-xs text-danger">{signInForm.formState.errors.email.message}</p>
        )}
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <Label htmlFor="password">Password</Label>
          <button
            type="button"
            onClick={() => {
              setServerError(null);
              setMode("reset");
            }}
            className="text-xs font-medium text-primary hover:underline"
          >
            Forgot password?
          </button>
        </div>
        <Input
          id="password"
          type="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          disabled={disabled || signInForm.formState.isSubmitting}
          {...signInForm.register("password")}
        />
        {signInForm.formState.errors.password && (
          <p className="text-xs text-danger">{signInForm.formState.errors.password.message}</p>
        )}
      </div>

      <Button
        type="submit"
        className="w-full"
        disabled={disabled || signInForm.formState.isSubmitting}
      >
        {signInForm.formState.isSubmitting ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <KeyRound className="h-4 w-4" />
        )}
        Sign in
      </Button>

      <p className="pt-2 text-center text-xs text-ink-muted">
        Need access? Ask your school coordinator or Merapath Programme Operations for an invitation.
      </p>
    </form>
  );
}
