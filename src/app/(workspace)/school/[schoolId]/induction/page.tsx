import { SchoolInduction } from "@/components/workspace/induction";
import { isDemoMode } from "@/lib/env";
import { LiveSchool } from "@/lib/workspace/live/pages";

export default async function Page({ params }: { params: Promise<{ schoolId: string }> }) {
  const { schoolId } = await params;
  if (isDemoMode()) return <SchoolInduction schoolId={schoolId} />;
  return <LiveSchool schoolId={schoolId} page="induction"><SchoolInduction schoolId={schoolId} /></LiveSchool>;
}
