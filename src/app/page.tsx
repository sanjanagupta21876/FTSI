import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PublicHome } from "@/components/public/home";
import { getPublicVideoUrl } from "@/features/registrations/queries";
import { getSessionContext } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/env";

export const metadata: Metadata = {
  title: { absolute: "FTSI | Future Tech School Initiative" },
  description: "A one-year partnership that helps schools build AI, cyber safety, innovation, entrepreneurship and industry links, led by the school and supported by FTSI.",
};

export default async function HomePage() {
  if (!isSupabaseConfigured()) return <PublicHome videoUrl={null} />;
  if (await getSessionContext()) redirect("/workspaces");
  return <PublicHome videoUrl={await getPublicVideoUrl()} />;
}
