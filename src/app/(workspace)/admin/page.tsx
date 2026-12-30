import { AdminHome } from "@/components/workspace/home/office";
import { isDemoMode, isSupabaseConfigured } from "@/lib/env";
import { createServerSupabaseClient } from "@/lib/database/server";
import { sessionCan } from "@/lib/auth/guards";
import { getSessionContext } from "@/lib/auth/session";
import Link from "next/link";
import { Award, Building2, History, Inbox, ShieldCheck, UserCheck, Users } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/states";
import { StatusLabel } from "@/components/shared/status-label";

export default async function AdminHomePage() {
  if (isDemoMode()) {
    return <AdminHome />;
  }

  const configured = isSupabaseConfigured();
  const session = configured ? await getSessionContext() : null;

  let schools: Array<{ id: string; name: string; city: string; state: string; status: string }> = [];
  let proposedMentors = 0;
  let readyScorecards = 0;
  let pendingInvites = 0;
  let newRegistrations = 0;
  const handlesRegistrations = !!session && sessionCan(session, "registration.manage");

  if (configured && session) {
    const supabase = await createServerSupabaseClient();
    const [schoolsRes, mentorsRes, scorecardsRes, invitesRes, registrationsRes] = await Promise.all([
      supabase!.from("schools").select("id, name, city, state, status").order("created_at", { ascending: false }).limit(25),
      supabase!.from("mentor_assignments").select("id", { count: "exact", head: true }).eq("status", "proposed"),
      supabase!.from("scorecards").select("id", { count: "exact", head: true }).eq("status", "signed"),
      supabase!.from("invitations").select("id", { count: "exact", head: true }).is("accepted_at", null).is("revoked_at", null),
      supabase!.from("registration_requests").select("id", { count: "exact", head: true }).eq("status", "new"),
    ]);
    schools = schoolsRes.data ?? [];
    proposedMentors = mentorsRes.count ?? 0;
    readyScorecards = scorecardsRes.count ?? 0;
    pendingInvites = invitesRes.count ?? 0;
    newRegistrations = registrationsRes.count ?? 0;
  }

  const stageCounts = {
    onboarding: schools.filter((s) => s.status === "onboarding").length,
    active: schools.filter((s) => s.status === "active").length,
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Programme overview"
        description="Schools by lifecycle stage, pending approvals and operational queues across FTSI."
        actions={
          <Button asChild size="sm">
            <Link href="/admin/schools">View schools</Link>
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card><CardContent className="p-5 flex items-center justify-between"><div><p className="text-xs font-medium text-ink-muted">Active schools</p><p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{stageCounts.active}</p></div><div className="flex h-10 w-10 items-center justify-center rounded-md bg-success-soft text-success"><Building2 className="h-5 w-5" /></div></CardContent></Card>
        <Card><CardContent className="p-5 flex items-center justify-between"><div><p className="text-xs font-medium text-ink-muted">In onboarding</p><p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{stageCounts.onboarding}</p></div><div className="flex h-10 w-10 items-center justify-center rounded-md bg-attention-soft text-attention"><ShieldCheck className="h-5 w-5" /></div></CardContent></Card>
        <Card><CardContent className="p-5 flex items-center justify-between"><div><p className="text-xs font-medium text-ink-muted">Mentor proposals</p><p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{proposedMentors}</p></div><div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary-soft text-primary"><UserCheck className="h-5 w-5" /></div></CardContent></Card>
        <Card><CardContent className="p-5 flex items-center justify-between"><div><p className="text-xs font-medium text-ink-muted">Scorecards to release</p><p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{readyScorecards}</p></div><div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary-soft text-primary"><Award className="h-5 w-5" /></div></CardContent></Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {schools.length === 0 ? (
            <EmptyState
              icon={<Building2 className="h-5 w-5" />}
              title="No schools registered yet"
              description="Once Supabase is connected and Programme Operations registers the first school, lifecycle progress and overdue work will appear here."
              action={<Button asChild variant="secondary" size="sm"><Link href="/admin/schools">Go to Schools</Link></Button>}
            />
          ) : (
            <Card>
              <CardHeader><CardTitle>Participating schools</CardTitle><CardDescription>Recent schools across onboarding and active delivery.</CardDescription></CardHeader>
              <CardContent className="p-0 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-border bg-surface-subtle text-left text-xs font-medium text-ink-muted">
                    <tr><th className="px-5 py-3">School</th><th className="px-5 py-3">Location</th><th className="px-5 py-3">Stage</th><th className="px-5 py-3 text-right">Action</th></tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {schools.map((s) => (
                      <tr key={s.id}><td className="px-5 py-3 font-medium text-ink">{s.name}</td><td className="px-5 py-3 text-ink-muted">{s.city}, {s.state}</td><td className="px-5 py-3"><StatusLabel status={s.status} /></td><td className="px-5 py-3 text-right"><Link href={`/admin/schools/${s.id}`} className="text-xs font-medium text-primary hover:underline">Open setup</Link></td></tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          )}
        </div>
        <Card className="h-fit">
          <CardHeader><CardTitle>Quick access</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {handlesRegistrations && <Link href="/admin/registrations" className="flex items-center justify-between rounded-md border border-border px-3.5 py-2.5 text-sm"><span className="flex items-center gap-2 font-medium text-ink"><Inbox className="h-4 w-4 text-ink-subtle" />New registrations</span><span className="text-xs">{newRegistrations}</span></Link>}
            <Link href="/admin/users" className="flex items-center justify-between rounded-md border border-border px-3.5 py-2.5 text-sm"><span className="flex items-center gap-2 font-medium text-ink"><Users className="h-4 w-4 text-ink-subtle" />Pending invitations</span><span className="text-xs">{pendingInvites}</span></Link>
            <Link href="/admin/audit-log" className="flex items-center justify-between rounded-md border border-border px-3.5 py-2.5 text-sm"><span className="flex items-center gap-2 font-medium text-ink"><History className="h-4 w-4 text-ink-subtle" />Security audit log</span></Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
