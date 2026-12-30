import { SchoolHome } from "@/components/workspace/home/school-home";
import { isDemoMode } from "@/lib/env";
import { LiveSchool } from "@/lib/workspace/live/pages";

export default async function SchoolHomePage({ params }: { params: Promise<{ schoolId: string }> }) {
  const { schoolId } = await params;
  if (isDemoMode()) return <SchoolHome schoolId={schoolId} />;
  return <LiveSchool schoolId={schoolId}><SchoolHome schoolId={schoolId} /></LiveSchool>;
}
