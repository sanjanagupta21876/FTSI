import { Suspense } from "react";
import { DemoSignIn } from "@/components/demo/account";
import { redirect } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { ConfigBanner } from "@/components/shared/banners";
import { SignInForm } from "@/features/auth/components/sign-in-form";
import { isDemoMode, isSupabaseConfigured } from "@/lib/env";
import { getSessionContext } from "@/lib/auth/session";

export default async function SignInPage() {
  if (isDemoMode()) return <Suspense><DemoSignIn /></Suspense>;
  const configured = isSupabaseConfigured();

  if (configured) {
    const session = await getSessionContext();
    if (session) {
      redirect("/workspaces");
    }
  }

  return (
    <div>
      {!configured && <ConfigBanner />}
      <Card>
        <CardContent className="p-6 sm:p-7">
          <SignInForm disabled={!configured} />
        </CardContent>
      </Card>
    </div>
  );
}
