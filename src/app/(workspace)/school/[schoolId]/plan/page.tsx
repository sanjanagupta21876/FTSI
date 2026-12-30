import { SchoolPlan } from "@/components/workspace/school-plan";
import { isDemoMode } from "@/lib/env";
import { LiveSchool } from "@/lib/workspace/live/pages";

export default async function SchoolPlanPage({ params }: { params: Promise<{ schoolId: string }> }) {
  const { schoolId } = await params;
  if (isDemoMode()) return <SchoolPlan schoolId={schoolId} />;
  return <LiveSchool schoolId={schoolId} page="plan"><SchoolPlan schoolId={schoolId} /></LiveSchool>;
}
