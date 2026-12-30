import { AdminSchools } from "@/components/demo/admin-schools";
import { createSchoolAction } from "@/features/schools/actions";
import { SchoolsPage } from "@/features/schools/components/schools-page";
import { listSchools, schoolPermissions } from "@/features/schools/queries";
import { requireInternalRole } from "@/lib/auth/guards";
import { isDemoMode } from "@/lib/env";

export default async function AdminSchoolsPage() {
  if (isDemoMode()) return <AdminSchools />;
  const { session, permitted } = await requireInternalRole(["admin", "programme", "ops"]);
  // The layout explains missing access, two-step sign-in or a missing connection.
  if (!session || !permitted) return null;
  return <SchoolsPage schools={await listSchools()} createSchool={schoolPermissions(session).create ? createSchoolAction : undefined} />;
}
