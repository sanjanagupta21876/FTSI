import { SchoolAudit } from "@/components/workspace/school-audit";
import { isDemoMode } from "@/lib/env";
import { LiveSchool } from "@/lib/workspace/live/pages";

export default async function SchoolAuditPage({ params }: { params: Promise<{ schoolId: string }> }) {
  const { schoolId } = await params;
  if (isDemoMode()) return <SchoolAudit schoolId={schoolId} />;
  return <LiveSchool schoolId={schoolId} page="audit"><SchoolAudit schoolId={schoolId} /></LiveSchool>;
}
