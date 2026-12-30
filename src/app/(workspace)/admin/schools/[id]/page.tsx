import { AdminSchoolDetail } from "@/components/demo/admin-schools";
import { NoPermissionState } from "@/components/shared/states";
import { proposeMentorAction } from "@/features/mentors/actions";
import { listMentors } from "@/features/mentors/queries";
import { activateSchoolAction, setSessionAction, setSetupItemAction, setStatusAction, updateSchoolAction } from "@/features/schools/actions";
import { SchoolPage } from "@/features/schools/components/school-page";
import { getSchool, schoolPermissions } from "@/features/schools/queries";
import { addClassAction, removeClassAction } from "@/features/team/actions";
import { requireInternalRole } from "@/lib/auth/guards";
import { todayInIndia } from "@/lib/dates";
import { isDemoMode } from "@/lib/env";

export default async function SchoolSetupPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (isDemoMode()) return <AdminSchoolDetail schoolId={id} />;
  const { session, permitted } = await requireInternalRole(["admin", "programme", "ops"]);
  if (!session || !permitted) return null;
  const [school, mentors] = await Promise.all([getSchool(id, session), listMentors()]);
  if (!school) return <NoPermissionState message="We could not find that school." backHref="/admin/schools" backLabel="Back to schools" />;
  return (
    <SchoolPage
      school={school}
      may={schoolPermissions(session)}
      mentors={mentors}
      today={todayInIndia()}
      actions={{
        updateSchool: updateSchoolAction, setSession: setSessionAction, setSetupItem: setSetupItemAction, activateSchool: activateSchoolAction,
        setStatus: setStatusAction, addClass: addClassAction, removeClass: removeClassAction, proposeMentor: proposeMentorAction,
      }}
    />
  );
}
