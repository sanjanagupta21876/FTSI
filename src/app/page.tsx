import { redirect } from "next/navigation";
import { PublicHome } from "@/components/public/home";
import { getPublicVideoUrl } from "@/features/registrations/queries";
import { getSessionContext } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/env";

export default async function HomePage() {
  if (!isSupabaseConfigured()) return <PublicHome videoUrl={null} />;
  if (await getSessionContext()) redirect("/workspaces");
  return <PublicHome videoUrl={await getPublicVideoUrl()} />;
}
