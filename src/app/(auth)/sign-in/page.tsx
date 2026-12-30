import { Suspense } from "react";
import { DemoSignIn } from "@/components/demo/account";
import { redirect } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { ConfigBanner } from "@/components/shared/banners";
import { SignInForm } from "@/features/auth/components/sign-in-form";
import { safeNext } from "@/features/auth/next";
import { isDemoMode, isSupabaseConfigured } from "@/lib/env";
import { getSessionContext } from "@/lib/auth/session";

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string; notice?: string }> }) {
  if (isDemoMode()) return <Suspense><DemoSignIn /></Suspense>;
  const { next, notice } = await searchParams;
  const configured = isSupabaseConfigured();

  if (configured) {
    const session = await getSessionContext();
    if (session) {
      redirect(safeNext(next));
    }
  }

  return (
    <div>
      {!configured && <ConfigBanner />}
      <Card>
        <CardContent className="p-6 sm:p-7">
          {notice === "link" && <p role="alert" className="mb-4 rounded-md border border-danger/25 bg-danger-soft px-3 py-2.5 text-sm text-danger">This link has expired, was already used or was opened in a different browser. Choose “Forgot password?” to get a new one.</p>}
          <SignInForm disabled={!configured} next={next} />
        </CardContent>
      </Card>
    </div>
  );
}
