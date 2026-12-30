import { redirect } from "next/navigation";
import { ConfigBanner } from "@/components/shared/banners";
import { Card, CardContent } from "@/components/ui/card";
import { NewPasswordForm } from "@/features/auth/components/join-forms";
import { createServerSupabaseClient } from "@/lib/database/server";

export default async function NewPasswordPage() {
  const db = await createServerSupabaseClient();
  if (!db) return <ConfigBanner />;
  const { data } = await db.auth.getUser();
  if (!data.user) redirect("/sign-in?notice=link");
  // People with two-step sign-in enter a code before they can change the password.
  const { data: level } = await db.auth.mfa.getAuthenticatorAssuranceLevel();
  if (level?.nextLevel === "aal2" && level.currentLevel !== "aal2") redirect("/mfa?next=/new-password");
  return (
    <Card>
      <CardContent className="space-y-5 p-6 sm:p-7">
        <div className="space-y-1.5">
          <h1 className="text-lg font-semibold text-ink">Choose a new password</h1>
          <p className="text-sm text-ink-muted">For {data.user.email}. Other devices will be signed out.</p>
        </div>
        <NewPasswordForm />
      </CardContent>
    </Card>
  );
}
