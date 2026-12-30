import { SchoolTeam } from "@/components/workspace/school-team";
import { NoPermissionState } from "@/components/shared/states";
import { addClassAction, removeClassAction, saveClubAction, setPillarLeadAction } from "@/features/team/actions";
import { TeamPage } from "@/features/team/components/team-page";
import { getSchoolTeam } from "@/features/team/queries";
import { requireSchoolAccess, sessionCan } from "@/lib/auth/guards";
import { isDemoMode, isSupabaseConfigured } from "@/lib/env";

export default async function SchoolTeamPage({ params }: { params: Promise<{ schoolId: string }> }) {
  const { schoolId } = await params;
  if (isDemoMode()) return <SchoolTeam schoolId={schoolId} />;
  // The layout explains a missing connection.
  if (!isSupabaseConfigured()) return null;
  const { session, permitted } = await requireSchoolAccess(schoolId, ["principal", "coordinator"]);
  const found = session && permitted ? await getSchoolTeam(schoolId) : null;
  if (!session || !found) return <NoPermissionState backHref={`/school/${schoolId}`} backLabel="Back to school" />;
  return (
    <TeamPage
      team={found.team}
      canEdit={["onboarding", "active"].includes(found.status) && sessionCan(session, "team.manage", schoolId)}
      actions={{ addClass: addClassAction, removeClass: removeClassAction, setPillarLead: setPillarLeadAction, saveClub: saveClubAction }}
    />
  );
}
