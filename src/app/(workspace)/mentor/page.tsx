import { MentorHomeDemo } from "@/components/demo/mentor-views";
import { isDemoMode, isSupabaseConfigured } from "@/lib/env";
import Link from "next/link";
import { Building2, ClipboardCheck, FileCheck2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/states";
import { StatusLabel } from "@/components/shared/status-label";
import { createServerSupabaseClient } from "@/lib/database/server";
import { getSessionContext } from "@/lib/auth/session";

export default async function MentorHomePage() {
  if (isDemoMode()) return <MentorHomeDemo />;

  const configured = isSupabaseConfigured();
  const session = configured ? await getSessionContext() : null;
  let schools: Array<{ id: string; name: string; city: string; status: string }> = [];
  if (configured && session && session.assignedSchoolIds.length > 0) {
    const supabase = await createServerSupabaseClient();
    const { data } = await supabase!.from("schools").select("id, name, city, status").in("id", session.assignedSchoolIds).order("name");
    schools = data ?? [];
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mentor workspace"
        description="Assigned schools sorted by support need, review queue and monthly visit status."
        actions={<Button asChild size="sm" variant="secondary"><Link href="/mentor/reviews"><FileCheck2 className="h-4 w-4" />Open reviews</Link></Button>}
      />
      {schools.length === 0 ? (
        <EmptyState icon={<Building2 className="h-5 w-5" />} title="No schools assigned yet" description="No schools assigned yet. Contact Operations." />
      ) : (
        <div className="space-y-3">
          {schools.map((school) => (
            <Card key={school.id}><CardContent className="p-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div><div className="flex items-center gap-2"><h2 className="text-base font-semibold">{school.name}</h2><StatusLabel status={school.status} /></div><p className="text-xs text-ink-muted">{school.city}</p></div><div className="flex gap-2"><Button asChild variant="secondary" size="sm"><Link href={`/mentor/schools/${school.id}`}>Summary</Link></Button><Button asChild size="sm"><Link href={`/mentor/schools/${school.id}/check-ins/new`}><ClipboardCheck className="h-4 w-4" />Log check-in</Link></Button></div></CardContent></Card>
          ))}
        </div>
      )}
    </div>
  );
}
