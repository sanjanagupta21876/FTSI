import { SchoolActivity } from "@/components/workspace/school-activity";
import { isDemoMode } from "@/lib/env";
import { LiveSchool } from "@/lib/workspace/live/pages";

export default async function Page({ params }: { params: Promise<{ schoolId: string; activityId: string }> }) {
  const p = await params;
  const screen = <SchoolActivity schoolId={p.schoolId} id={p.activityId} />;
  return isDemoMode() ? screen : <LiveSchool schoolId={p.schoolId} page="activities">{screen}</LiveSchool>;
}
