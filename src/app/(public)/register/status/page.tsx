import type { Metadata } from "next";
import { DemoRegistrationStatus } from "@/components/demo/registrations";
import { ConfigBanner } from "@/components/shared/banners";
import { Card, CardContent } from "@/components/ui/card";
import { answerRegistrationAction, checkRegistrationAction } from "@/features/registrations/actions";
import { RegistrationStatusPage } from "@/features/registrations/components/registration-status";
import { isReference } from "@/features/registrations/types";
import { isDemoMode, isSupabaseConfigured } from "@/lib/env";

export const metadata: Metadata = { title: "Check your registration" };

export default async function StatusPage({ searchParams }: { searchParams: Promise<{ ref?: string | string[] }> }) {
  const { ref } = await searchParams;
  const reference = isReference(ref) ? ref : "";
  return (
    <div className="mx-auto max-w-2xl space-y-5 px-4 py-8 sm:px-6 sm:py-10">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-semibold text-ink">Check your registration</h1>
        <p className="text-sm text-ink-muted">See where your school&apos;s registration is, and answer questions from FTSI.</p>
      </div>
      {!isDemoMode() && !isSupabaseConfigured() ? <ConfigBanner /> : (
        <Card><CardContent className="p-4 sm:p-6">
          {isDemoMode() ? <DemoRegistrationStatus reference={reference} /> : <RegistrationStatusPage reference={reference} check={checkRegistrationAction} answer={answerRegistrationAction} />}
        </CardContent></Card>
      )}
    </div>
  );
}
