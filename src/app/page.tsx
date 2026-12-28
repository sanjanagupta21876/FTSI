import { redirect } from "next/navigation";
import { getSessionContext } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/env";

export default async function HomePage() {
  if (isSupabaseConfigured()) {
    const session = await getSessionContext();
    if (session) {
      redirect("/workspaces");
    }
  }
  redirect("/sign-in");
}
