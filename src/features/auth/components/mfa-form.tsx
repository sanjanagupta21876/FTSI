"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Loader2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createBrowserSupabaseClient } from "@/lib/database/client";
import { verifyMfaCodeAction } from "../actions";

type VerifiedFactor = {
  id: string;
  friendlyName: string;
};

export function MfaForm({
  factors,
  supabaseConfigured,
  next,
}: {
  factors: VerifiedFactor[];
  supabaseConfigured: boolean;
  next?: string;
}) {
  const router = useRouter();
  const [selectedFactorId, setSelectedFactorId] = React.useState(factors[0]?.id ?? "");
  const [code, setCode] = React.useState("");
  const [qrSvg, setQrSvg] = React.useState<string | null>(null);
  const [secret, setSecret] = React.useState<string | null>(null);
  const [enrolling, setEnrolling] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const startEnrollment = async () => {
    setError(null);
    setEnrolling(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const { data, error: enrollErr } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "FTSI OS Authenticator",
      });
      if (enrollErr || !data) {
        setError("Could not start authenticator setup. Please try again.");
        return;
      }
      setSelectedFactorId(data.id);
      setQrSvg(data.totp.qr_code);
      setSecret(data.totp.secret);
    } catch {
      setError("Authenticator setup requires a configured Supabase connection.");
    } finally {
      setEnrolling(false);
    }
  };

  const onVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!selectedFactorId) {
      setError("Set up an authenticator app first.");
      return;
    }
    setSubmitting(true);
    const res = await verifyMfaCodeAction({ factorId: selectedFactorId, code, next });
    setSubmitting(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    router.push(res.data.redirectTo);
    router.refresh();
  };

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <div className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-primary-soft text-primary mb-1">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <h2 className="text-lg font-semibold text-ink">Two-step verification</h2>
        <p className="text-sm text-ink-muted">
          FTSI staff and mentors enter a code from their phone each time they sign in.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-danger/25 bg-danger-soft px-3 py-2.5 text-sm text-danger"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!selectedFactorId && !qrSvg && (
        <Button
          type="button"
          onClick={startEnrollment}
          disabled={!supabaseConfigured || enrolling}
          className="w-full"
        >
          {enrolling && <Loader2 className="h-4 w-4 animate-spin" />}
          Set up authenticator app
        </Button>
      )}

      {qrSvg && (
        <div className="rounded-md border border-border bg-surface-subtle p-4 space-y-3 text-center">
          <p className="text-xs text-ink-muted">
            Scan this code in Google Authenticator, Authy or 1Password, then enter the 6-digit code below.
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qrSvg} alt="Authenticator QR code" className="mx-auto h-40 w-40 rounded bg-white p-2 border border-border" />
          {secret && (
            <p className="font-mono text-xs text-ink break-all">
              Manual key: <span className="font-semibold">{secret}</span>
            </p>
          )}
        </div>
      )}

      {(selectedFactorId || qrSvg) && (
        <form onSubmit={onVerify} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="mfa-code">6-digit verification code</Label>
            <Input
              id="mfa-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="000000"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              className="text-center font-mono text-lg tracking-[0.35em]"
              disabled={submitting}
            />
          </div>
          <Button type="submit" className="w-full" disabled={submitting || code.length !== 6}>
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Verify and continue
          </Button>
        </form>
      )}
    </div>
  );
}
