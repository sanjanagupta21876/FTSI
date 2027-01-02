import { SchoolMou } from "@/components/workspace/mou";
import { isDemoMode } from "@/lib/env";
import { LiveSchool } from "@/lib/workspace/live/pages";

export default async function Page({ params }: { params: Promise<{ schoolId: string }> }) {
  const { schoolId } = await params;
  if (isDemoMode()) return <SchoolMou schoolId={schoolId} />;
  return <LiveSchool schoolId={schoolId} page="mou"><SchoolMou schoolId={schoolId} /></LiveSchool>;
}
