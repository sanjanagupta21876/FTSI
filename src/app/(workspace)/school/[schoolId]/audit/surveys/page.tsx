import { AuditSurveys } from "@/components/workspace/school-audit";
import { isDemoMode } from "@/lib/env";
import { LiveSchool } from "@/lib/workspace/live/pages";

export default async function AuditSurveysPage({ params }: { params: Promise<{ schoolId: string }> }) {
  const { schoolId } = await params;
  if (isDemoMode()) return <AuditSurveys schoolId={schoolId} />;
  return <LiveSchool schoolId={schoolId} page="audit"><AuditSurveys schoolId={schoolId} /></LiveSchool>;
}
