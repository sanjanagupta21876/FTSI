import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { DemoRegister } from "@/components/demo/registrations";
import { ConfigBanner } from "@/components/shared/banners";
import { Card, CardContent } from "@/components/ui/card";
import { submitRegistrationAction } from "@/features/registrations/actions";
import { RegisterForm } from "@/features/registrations/components/register-form";
import { todayInIndia } from "@/lib/dates";
import { isDemoMode, isSupabaseConfigured } from "@/lib/env";

export const metadata: Metadata = { title: "Register your school" };

export default async function RegisterPage() {
  // The audit dates start from today, so this page is made fresh for each visit.
  await connection();
  return (
    <div className="mx-auto max-w-2xl space-y-5 px-4 py-8 sm:px-6 sm:py-10">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-semibold text-ink">Register your school</h1>
        <p className="text-sm text-ink-muted">This takes about ten minutes. A Principal, vice principal or senior teacher can fill it in. What you type stays in this browser tab until you send it.</p>
        <p className="text-sm"><Link href="/register/status" className="inline-flex min-h-11 items-center font-medium text-primary hover:underline sm:min-h-0">Already registered? Check your registration</Link></p>
      </div>
      {!isDemoMode() && !isSupabaseConfigured() ? <ConfigBanner /> : (
        <Card><CardContent className="p-4 sm:p-6">
          {isDemoMode() ? <DemoRegister /> : <RegisterForm today={todayInIndia()} submit={submitRegistrationAction} />}
        </CardContent></Card>
      )}
    </div>
  );
}
