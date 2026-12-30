import { SchoolTeam } from "@/components/workspace/school-team";
import { isDemoMode } from "@/lib/env";
import { LiveSchool } from "@/lib/workspace/live/pages";

export default async function SchoolTeamPage({ params }: { params: Promise<{ schoolId: string }> }) {
  const { schoolId } = await params;
  if (isDemoMode()) return <SchoolTeam schoolId={schoolId} />;
  return <LiveSchool schoolId={schoolId} page="team"><SchoolTeam schoolId={schoolId} /></LiveSchool>;
}
