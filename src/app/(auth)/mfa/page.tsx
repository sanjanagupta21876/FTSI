import { redirect } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { ConfigBanner } from "@/components/shared/banners";
import { MfaForm } from "@/features/auth/components/mfa-form";
import { isSupabaseConfigured } from "@/lib/env";
import { createServerSupabaseClient } from "@/lib/database/server";

export default async function MfaPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const configured = isSupabaseConfigured();
  let factors: Array<{ id: string; friendlyName: string }> = [];

  if (configured) {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = (await supabase?.auth.getUser()) ?? { data: { user: null } };

    if (!user) {
      redirect("/sign-in");
    }

    const { data: factorList } = (await supabase?.auth.mfa.listFactors()) ?? {
      data: null,
    };
    factors = (factorList?.totp ?? []).map((f) => ({
      id: f.id,
      friendlyName: f.friendly_name ?? "Authenticator app",
    }));
  }

  return (
    <div>
      {!configured && <ConfigBanner />}
      <Card>
        <CardContent className="p-6 sm:p-7">
          <MfaForm factors={factors} supabaseConfigured={configured} next={next} />
        </CardContent>
      </Card>
    </div>
  );
}
