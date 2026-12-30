import { SchoolActivities } from "@/components/workspace/school-activities";
import { isDemoMode } from "@/lib/env";
import { LiveSchool } from "@/lib/workspace/live/pages";

export default async function Page({ params }: { params: Promise<{ schoolId: string }> }) {
  const p = await params;
  const screen = <SchoolActivities schoolId={p.schoolId} />;
  return isDemoMode() ? screen : <LiveSchool schoolId={p.schoolId} page="activities">{screen}</LiveSchool>;
}
