import { SchoolSetup } from "@/components/workspace/setup";
import { isDemoMode } from "@/lib/env";
import { LiveSchool } from "@/lib/workspace/live/pages";

export default async function SchoolSetupPage({ params }: { params: Promise<{ schoolId: string }> }) {
  const { schoolId } = await params;
  if (isDemoMode()) return <SchoolSetup schoolId={schoolId} />;
  return <LiveSchool schoolId={schoolId} page="setup"><SchoolSetup schoolId={schoolId} /></LiveSchool>;
}
