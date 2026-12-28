import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ConfigBanner } from "@/components/shared/banners";
import { isSupabaseConfigured } from "@/lib/env";

export default async function AcceptInvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const configured = isSupabaseConfigured();
  const hasTokenShape = token.length >= 16;

  return (
    <div className="space-y-4">
      {!configured && <ConfigBanner />}
      <Card>
        <CardContent className="p-6 sm:p-7 space-y-4">
          <div className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-primary-soft text-primary">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-ink">Accept invitation</h2>
            <p className="text-sm text-ink-muted leading-relaxed">
              {hasTokenShape
                ? "Invitations are single-use and valid for 7 days. Once Supabase is configured, this screen verifies the hashed invitation token server-side, sets your 12+ character password, and activates your assigned role."
                : "This invitation link appears incomplete or invalid. Request a new invitation from Programme Operations."}
            </p>
          </div>
          <Button asChild variant="secondary" className="w-full">
            <Link href="/sign-in">Go to sign in</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
