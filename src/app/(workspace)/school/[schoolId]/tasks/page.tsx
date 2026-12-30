import { SchoolTasks } from "@/components/workspace/school-tasks";
import { isDemoMode } from "@/lib/env";
import { LiveSchool } from "@/lib/workspace/live/pages";

export default async function SchoolTasksPage({ params }: { params: Promise<{ schoolId: string }> }) {
  const { schoolId } = await params;
  if (isDemoMode()) return <SchoolTasks schoolId={schoolId} />;
  return <LiveSchool schoolId={schoolId} page="tasks"><SchoolTasks schoolId={schoolId} /></LiveSchool>;
}
