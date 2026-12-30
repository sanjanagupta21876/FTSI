import { ActivityFormPage } from "@/components/workspace/school-forms";
import { isDemoMode } from "@/lib/env";
import { LiveSchool } from "@/lib/workspace/live/pages";

export default async function Page({ params }: { params: Promise<{ schoolId: string; activityId: string }> }) {
  const p = await params;
  const screen = <ActivityFormPage schoolId={p.schoolId} activityId={p.activityId} />;
  return isDemoMode() ? screen : <LiveSchool schoolId={p.schoolId} page="activities">{screen}</LiveSchool>;
}
